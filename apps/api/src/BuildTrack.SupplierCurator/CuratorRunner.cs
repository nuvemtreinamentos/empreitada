using System.Text.Json.Nodes;
using Microsoft.Extensions.Logging;

namespace BuildTrack.SupplierCurator;

/// <summary>
/// Execução mensal: um lote por cidade e grupo, um de cada vez, com teto por lote e por mês.
/// Todo o estado fica no banco, então uma reinicialização continua de onde parou.
/// </summary>
public class CuratorRunner(
    Db db, IAgentSessions sessions, ToolDispatcher dispatcher, CuratorOptions options,
    TimeProvider clock, ILogger<CuratorRunner> logger)
{
    private const int MaxAttempts = 3;

    private string Month => clock.GetUtcNow().ToOffset(TimeSpan.FromHours(-3)).ToString("yyyy-MM");

    /// <summary>Recusa um usuário de banco com acesso além do necessário.</summary>
    public async Task EnsureLeastPrivilegeAsync(CancellationToken ct)
    {
        var rows = await db.QueryAsync(
            """
            SELECT r.rolsuper OR r.rolbypassrls
                OR has_table_privilege('public.platform_suppliers', 'INSERT,UPDATE,DELETE')
                OR COALESCE(has_table_privilege(to_regclass('public.suppliers'), 'SELECT,INSERT,UPDATE,DELETE'), false)
                OR COALESCE(has_table_privilege(to_regclass('public.projects'), 'SELECT,INSERT,UPDATE,DELETE'), false)
                AS excessivo
            FROM pg_roles r WHERE r.rolname = current_user
            """, ct);
        if ((bool)rows[0]["excessivo"]!)
            throw new InvalidOperationException("CURADOR_FORNECEDORES_DB deve usar o papel curador_agente, não um usuário com mais privilégios.");
    }

    /// <returns>Verdadeiro se um lote foi processado.</returns>
    public async Task<bool> RunNextAsync(CancellationToken ct)
    {
        if (!options.Enabled) return false;

        // Limite de concorrência: um lote por vez, mesmo com mais de uma instância do worker.
        await using var connection = await db.OpenAsync(ct);
        await using (var acquire = Db.Command(connection, "SELECT pg_try_advisory_lock(hashtext(@n))", ("n", CuratorOptions.Agent)))
            if (await acquire.ExecuteScalarAsync(ct) is not true) return false;
        try { return await RunLockedAsync(ct); }
        finally
        {
            await using var release = Db.Command(connection, "SELECT pg_advisory_unlock(hashtext(@n))", ("n", CuratorOptions.Agent));
            await release.ExecuteNonQueryAsync(CancellationToken.None);
        }
    }

    private async Task<bool> RunLockedAsync(CancellationToken ct)
    {
        await db.ExecuteAsync(
            "INSERT INTO curador_fornecedores.execucoes (competencia) VALUES (@m) ON CONFLICT (competencia) DO NOTHING",
            ct, ("m", Month));
        // Execuções de meses anteriores que não terminaram não são retomadas com o orçamento do mês novo.
        var executions = await db.QueryAsync(
            """
            SELECT id, status FROM curador_fornecedores.execucoes
            WHERE competencia = @m AND status IN ('pendente', 'executando')
            """, ct, ("m", Month));
        if (executions.Count == 0) return false;
        var execution = Guid.Parse((string)executions[0]["id"]!);

        if ((string?)executions[0]["status"] == "pendente" && !await PrepareAsync(execution, ct)) return false;

        var batches = await db.QueryAsync(
            """
            SELECT id, codigo_ibge, grupo, session_id, status, tentativas, custo_centavos, iniciado_em
            FROM curador_fornecedores.lotes
            WHERE execucao_id = @e AND (status IN ('pendente', 'executando') OR status = 'falhou' AND tentativas < @max)
            ORDER BY CASE status WHEN 'executando' THEN 0 WHEN 'pendente' THEN 1 ELSE 2 END, codigo_ibge, grupo LIMIT 1
            """, ct, ("e", execution), ("max", MaxAttempts));
        if (batches.Count == 0)
        {
            await db.ExecuteAsync(
                """
                UPDATE curador_fornecedores.execucoes SET atualizado_em = now(), status = CASE WHEN EXISTS
                    (SELECT 1 FROM curador_fornecedores.lotes WHERE execucao_id = @e AND status = 'falhou')
                    THEN 'falhou' ELSE 'concluida' END
                WHERE id = @e
                """, ct, ("e", execution));
            return false;
        }
        return await RunBatchAsync(execution, batches[0], ct);
    }

    private async Task<bool> PrepareAsync(Guid execution, CancellationToken ct)
    {
        await db.ExecuteAsync(
            """
            INSERT INTO curador_fornecedores.lotes (execucao_id, codigo_ibge, grupo)
            SELECT @e, c.codigo_ibge, g.grupo FROM curador_fornecedores.cidades c
            CROSS JOIN (SELECT DISTINCT grupo FROM curador_fornecedores.categorias) g
            WHERE c.ativa ON CONFLICT DO NOTHING
            """, ct, ("e", execution));
        // Um novo pedido manual libera mais três tentativas aos lotes que falharam.
        await db.ExecuteAsync(
            "UPDATE curador_fornecedores.lotes SET tentativas = 0 WHERE execucao_id = @e AND status = 'falhou'",
            ct, ("e", execution));
        // Sem cidades ou categorias, a execução aguarda a configuração.
        return await db.ExecuteAsync(
            """
            UPDATE curador_fornecedores.execucoes SET status = 'executando', atualizado_em = now()
            WHERE id = @e AND EXISTS (SELECT 1 FROM curador_fornecedores.lotes WHERE execucao_id = @e)
            """, ct, ("e", execution)) == 1;
    }

    private async Task<bool> RunBatchAsync(Guid execution, JsonObject row, CancellationToken ct)
    {
        var batch = Guid.Parse((string)row["id"]!);
        var city = (string)row["codigo_ibge"]!;
        var group = (string)row["grupo"]!;
        var sessionId = (string?)row["session_id"];

        using var scope = logger.BeginScope(new Dictionary<string, object>
        {
            ["agente"] = CuratorOptions.Agent, ["cidade"] = city, ["lote"] = batch
        });

        if ((string?)row["status"] != "executando")
        {
            var spent = await db.QueryAsync(
                """
                SELECT COALESCE(SUM(l.custo_centavos), 0)::int AS total FROM curador_fornecedores.lotes l
                JOIN curador_fornecedores.execucoes e ON e.id = l.execucao_id WHERE e.competencia = @m
                """, ct, ("m", Month));
            var monthly = options.MonthlyLimitCents - (int)spent[0]["total"]!;
            if (monthly <= 0)
            {
                await db.ExecuteAsync(
                    "UPDATE curador_fornecedores.execucoes SET status = 'pausada_orcamento', atualizado_em = now() WHERE id = @e",
                    ct, ("e", execution));
                logger.LogWarning("Teto mensal atingido. agente={Agent} competencia={Month}", CuratorOptions.Agent, Month);
                return false;
            }
            // O teto do lote vale para a soma de todas as tentativas.
            var budget = Math.Min(options.BatchLimitCents - (int)row["custo_centavos"]!, monthly);
            if (budget <= 0)
            {
                await db.ExecuteAsync(
                    "UPDATE curador_fornecedores.lotes SET status = 'orcamento', atualizado_em = now() WHERE id = @id",
                    ct, ("id", batch));
                return true;
            }
            try
            {
                sessionId = await sessions.StartAsync(batch, Instruction(city, group), budget, ct);
            }
            catch (Exception ex) when (ex is not OperationCanceledException || !ct.IsCancellationRequested)
            {
                await FailAsync(batch, ex, ct);
                return true;
            }
            await db.ExecuteAsync(
                """
                UPDATE curador_fornecedores.lotes SET status = 'executando', session_id = @s, erro = NULL,
                    custo_anterior_centavos = custo_centavos, iniciado_em = now(), atualizado_em = now() WHERE id = @id
                """, ct, ("s", sessionId), ("id", batch));
        }

        try
        {
            await FollowAsync(batch, sessionId!, city, ct);
        }
        catch (Exception ex) when (!ct.IsCancellationRequested)
        {
            await FailAsync(batch, ex, ct);
        }
        return true;
    }

    private async Task FollowAsync(Guid batch, string sessionId, string city, CancellationToken ct)
    {
        var deadline = clock.GetUtcNow().AddMinutes(options.BatchTimeoutMinutes);
        while (true)
        {
            ct.ThrowIfCancellationRequested();
            var state = await sessions.ReadAsync(sessionId, ct);
            await db.ExecuteAsync(
                "UPDATE curador_fornecedores.lotes SET custo_centavos = custo_anterior_centavos + @c, atualizado_em = now() WHERE id = @id",
                ct, ("c", state.CostCents), ("id", batch));

            // Ferramentas do próprio agente (web) em dúvida não são liberadas automaticamente.
            foreach (var id in state.BuiltInConfirmations)
            {
                await dispatcher.RejectAsync(sessionId, "ferramenta_interna", "Confirmação negada: " + id, ct);
                await sessions.ConfirmAsync(sessionId, id, false, ct);
            }
            foreach (var call in state.Calls)
            {
                if (call.NeedsConfirmation)
                {
                    var allow = ToolDispatcher.Tools.Contains(call.Name);
                    await sessions.ConfirmAsync(sessionId, call.Id, allow, ct);
                    if (!allow)
                    {
                        await dispatcher.RejectAsync(sessionId, call.Name, "Ferramenta desconhecida ou de outro agente.", ct);
                        continue;
                    }
                }
                var result = await dispatcher.ExecuteAsync(sessionId, call.Id, call.Name, call.Input, ct);
                await sessions.ReplyAsync(sessionId, call.Id, result, ct);
            }

            if (state.Finished)
            {
                var status = state.StopReason == "budget_reached" ? "orcamento" : "concluido";
                var done = await db.ExecuteAsync(
                    """
                    UPDATE curador_fornecedores.lotes SET status = @st, erro = NULL, atualizado_em = now()
                    WHERE id = @id AND (@st = 'orcamento' OR resumo IS NOT NULL)
                    """, ct, ("st", status), ("id", batch));
                if (done == 0) throw new InvalidOperationException(state.Error ?? "A sessão encerrou sem concluir_lote.");
                logger.LogInformation(
                    "Lote {Status}. agente={Agent} sessao={Session} cidade={City} lote={Batch} custo_centavos={Cost}",
                    status, CuratorOptions.Agent, sessionId, city, batch, state.CostCents);
                return;
            }
            if (clock.GetUtcNow() > deadline) throw new TimeoutException("Tempo limite do lote excedido.");
            if (state.Calls.Count == 0 && state.BuiltInConfirmations.Count == 0)
                await Task.Delay(TimeSpan.FromSeconds(options.PollSeconds), ct);
        }
    }

    // A próxima tentativa cria outra sessão; o custo já gasto continua contabilizado.
    private async Task FailAsync(Guid batch, Exception exception, CancellationToken ct)
    {
        logger.LogError(exception, "Falha no lote. agente={Agent} lote={Batch}", CuratorOptions.Agent, batch);
        await db.ExecuteAsync(
            """
            UPDATE curador_fornecedores.lotes SET status = 'falhou', tentativas = tentativas + 1, erro = @e, atualizado_em = now()
            WHERE id = @id
            """, ct, ("e", exception.Message), ("id", batch));
    }

    private static string Instruction(string city, string group) =>
        $"Processe somente o lote da cidade de código IBGE {city}, grupo de categorias \"{group}\". " +
        "Ao terminar, chame concluir_lote com esse código e esse grupo.";
}
