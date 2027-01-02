using System.Text.Encodings.Web;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using Microsoft.Extensions.Logging;
using static BuildTrack.SupplierCurator.Json;

namespace BuildTrack.SupplierCurator;

public record Batch(Guid Id, string CityCode, string Group, string SessionId);
public record ToolResult(string Content, bool IsError);

/// <summary>
/// Lista fechada de ferramentas deste agente. Só atende sessões registradas em lotes próprios;
/// tudo o mais é rejeitado e registrado.
/// </summary>
public partial class ToolDispatcher(Db db, ILogger<ToolDispatcher> logger)
{
    public static readonly IReadOnlySet<string> Tools = new HashSet<string>(StringComparer.Ordinal)
    {
        "listar_cidades_ativas", "listar_categorias", "consultar_cnpj_por_cidade", "buscar_fornecedor",
        "propor_alteracao_fornecedor", "registrar_pendencia", "concluir_lote"
    };

    private static readonly JsonSerializerOptions Output = new() { Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping };

    private sealed class ToolException(string message) : Exception(message);

    public async Task<ToolResult> ExecuteAsync(string sessionId, string toolUseId, string tool, JsonElement input, CancellationToken ct)
    {
        var batch = await FindBatchAsync(sessionId, ct);
        if (batch == null) return await RejectAsync(sessionId, tool, "Sessão não pertence a este agente.", ct);
        if (!Tools.Contains(tool)) return await RejectAsync(sessionId, tool, "Ferramenta desconhecida ou de outro agente.", ct);

        // Retomada: uma chamada já atendida devolve o mesmo resultado sem executar de novo.
        var previous = await db.QueryAsync(
            "SELECT resultado, erro FROM curador_fornecedores.chamadas WHERE session_id = @s AND tool_use_id = @t",
            ct, ("s", sessionId), ("t", toolUseId));
        if (previous.Count == 1) return new ToolResult((string)previous[0]["resultado"]!, (bool)previous[0]["erro"]!);

        ToolResult result;
        try
        {
            var args = input.ValueKind == JsonValueKind.Object ? JsonObject.Create(input)! : new JsonObject();
            object value = tool switch
            {
                "listar_cidades_ativas" => await CitiesAsync(ct),
                "listar_categorias" => await CategoriesAsync(Text(args, "grupo"), ct),
                "consultar_cnpj_por_cidade" => await EstablishmentsAsync(batch, args, ct),
                "buscar_fornecedor" => await SearchAsync(args, ct),
                "propor_alteracao_fornecedor" => await ProposeAsync(batch, args, ct),
                "registrar_pendencia" => await PendingAsync(batch, args, ct),
                _ => await FinishAsync(batch, args, ct)
            };
            result = new ToolResult(JsonSerializer.Serialize(value, Output), false);
        }
        catch (ToolException ex) { result = new ToolResult(ex.Message, true); }
        catch (Exception ex) when (ex is InvalidOperationException or FormatException)
        {
            result = new ToolResult("Parâmetros inválidos.", true);
        }

        await db.ExecuteAsync(
            """
            INSERT INTO curador_fornecedores.chamadas (session_id, tool_use_id, ferramenta, resultado, erro)
            VALUES (@s, @t, @f, @r, @e) ON CONFLICT DO NOTHING
            """, ct, ("s", sessionId), ("t", toolUseId), ("f", tool), ("r", result.Content), ("e", result.IsError));
        return result;
    }

    public async Task<ToolResult> RejectAsync(string sessionId, string tool, string reason, CancellationToken ct)
    {
        logger.LogWarning("Chamada rejeitada. agente={Agent} sessao={Session} ferramenta={Tool} motivo={Reason}",
            CuratorOptions.Agent, sessionId, tool, reason);
        await db.ExecuteAsync(
            "INSERT INTO curador_fornecedores.rejeicoes (session_id, ferramenta, motivo) VALUES (@s, @f, @m)",
            ct, ("s", sessionId), ("f", tool), ("m", reason));
        return new ToolResult(reason, true);
    }

    private async Task<Batch?> FindBatchAsync(string sessionId, CancellationToken ct)
    {
        var rows = await db.QueryAsync(
            """
            SELECT id, codigo_ibge, grupo FROM curador_fornecedores.lotes
            WHERE session_id = @s AND status = 'executando'
            """, ct, ("s", sessionId));
        return rows.Count == 1
            ? new Batch(Guid.Parse((string)rows[0]["id"]!), (string)rows[0]["codigo_ibge"]!, (string)rows[0]["grupo"]!, sessionId)
            : null;
    }

    private Task<List<JsonObject>> CitiesAsync(CancellationToken ct) => db.QueryAsync(
        """
        SELECT nome, uf, codigo_ibge, 'ativa' AS status, raio_km, vizinhas AS cidades_vizinhas
        FROM curador_fornecedores.cidades WHERE ativa ORDER BY nome
        """, ct);

    private Task<List<JsonObject>> CategoriesAsync(string? group, CancellationToken ct) => db.QueryAsync(
        """
        SELECT nome, grupo, tipo, termos AS termos_busca, sinonimos, cnaes, exige_registro AS exige_registro_profissional
        FROM curador_fornecedores.categorias WHERE @g = '' OR grupo = @g ORDER BY grupo, nome
        """, ct, ("g", group ?? ""));

    private async Task<object> EstablishmentsAsync(Batch batch, JsonObject args, CancellationToken ct)
    {
        var city = Required(args, "codigo_ibge");
        var allowed = await db.QueryAsync(
            """
            SELECT 1 AS ok FROM curador_fornecedores.cidades
            WHERE codigo_ibge = @lote AND (@cidade = @lote OR @cidade = ANY(vizinhas))
            """, ct, ("lote", batch.CityCode), ("cidade", city));
        if (allowed.Count == 0) throw new ToolException("A cidade consultada não pertence a este lote.");
        var cnaes = Strings(args, "cnaes").Select(Digits).Where(code => code.Length == 7).Distinct().ToArray();
        var known = await db.QueryAsync("SELECT codigo FROM curador_fornecedores.cnaes WHERE codigo = ANY(@c)", ct, ("c", cnaes));
        if (cnaes.Length == 0 || known.Count != cnaes.Length)
            throw new ToolException("CNAE inexistente na tabela oficial. Registre pendência cnae_duvidoso.");
        var secondary = args["incluir_secundarios"]?.GetValue<bool>() ?? true;
        var page = Math.Max(1, args["pagina"]?.GetValue<int>() ?? 1);

        var rows = await db.QueryAsync(
            """
            SELECT cnpj, razao_social, nome_fantasia, cnae_principal, cnaes_secundarios, mei, telefone, email, endereco,
                   atualizado_em AS data_importacao
            FROM curador_fornecedores.estabelecimentos
            WHERE codigo_ibge = @cidade AND (cnae_principal = ANY(@c) OR (@sec AND cnaes_secundarios && @c))
            ORDER BY cnpj LIMIT 51 OFFSET @offset
            """, ct, ("cidade", city), ("c", cnaes), ("sec", secondary), ("offset", (page - 1) * 50));

        foreach (var row in rows.Take(50))
            await db.ExecuteAsync(
                """
                INSERT INTO curador_fornecedores.candidatos (cnpj, codigo_ibge, nome, lote_id)
                VALUES (@cnpj, @cidade, @nome, @lote) ON CONFLICT DO NOTHING
                """, ct, ("cnpj", (string)row["cnpj"]!), ("cidade", city),
                ("nome", Text(row, "nome_fantasia") ?? Text(row, "razao_social") ?? ""), ("lote", batch.Id));
        return new { pagina = page, tem_mais = rows.Count > 50, fonte = "Receita Federal - dados abertos CNPJ", itens = rows.Take(50) };
    }

    private async Task<object> SearchAsync(JsonObject args, CancellationToken ct)
    {
        var identifiers = new[] { NormalizeIdentifier(Text(args, "cnpj")), NormalizeIdentifier(Text(args, "registro_profissional")) }
            .Where(value => value.Length > 0).ToArray();
        var name = Text(args, "nome") ?? "";
        var phone = Digits(Text(args, "telefone") ?? "");
        if (identifiers.Length == 0 && name.Length < 3 && phone.Length < 8)
            throw new ToolException("Informe CNPJ, registro, nome (3+ letras) ou telefone (8+ dígitos).");
        var args2 = new (string, object?)[] { ("i", identifiers), ("n", name.Length < 3 ? "" : name), ("t", phone.Length < 8 ? "" : phone) };

        var registered = await db.QueryAsync(
            """
            SELECT identifier_type, identifier, name, phone, email, categories, served_cities
            FROM public.platform_suppliers
            WHERE regexp_replace(upper(identifier), '[^A-Z0-9]', '', 'g') = ANY(@i)
               OR (@n <> '' AND strpos(lower(name), lower(@n)) > 0)
               OR (@t <> '' AND strpos(regexp_replace(COALESCE(phone, ''), '[^0-9]', '', 'g'), @t) > 0)
            LIMIT 20
            """, ct, args2);
        var pending = await db.QueryAsync(
            """
            SELECT identificador_tipo, identificador, dados->>'nome' AS nome, status
            FROM curador_fornecedores.propostas
            WHERE regexp_replace(upper(identificador), '[^A-Z0-9]', '', 'g') = ANY(@i)
               OR (@n <> '' AND strpos(lower(dados->>'nome'), lower(@n)) > 0)
               OR (@t <> '' AND strpos(regexp_replace(COALESCE(dados#>>'{contato_comercial,telefone}', ''), '[^0-9]', '', 'g'), @t) > 0)
            LIMIT 20
            """, ct, args2);
        return new { cadastrados = registered, propostas = pending };
    }

    private async Task<object> ProposeAsync(Batch batch, JsonObject args, CancellationToken ct)
    {
        var key = Required(args, "chave_idempotencia");
        var type = Required(args, "tipo_alteracao");
        if (type is not ("criar" or "atualizar")) throw new ToolException("tipo_alteracao inválido.");
        var identifier = args["identificador"] as JsonObject ?? throw new ToolException("identificador é obrigatório.");
        var identifierType = Required(identifier, "tipo");
        var value = NormalizeIdentifier(Required(identifier, "valor"));
        if (identifierType is not ("cnpj" or "crea" or "cau")) throw new ToolException("Use cnpj, crea ou cau.");
        if (identifierType == "cnpj" ? !Cnpj().IsMatch(value) : value.Length < 4 || !value.Any(char.IsDigit))
            throw new ToolException("Identificador inválido. Autônomo sem CNPJ ou registro vai para registrar_pendencia.");
        var data = args["dados"] as JsonObject ?? throw new ToolException("dados é obrigatório.");
        Required(data, "nome");
        var confidence = args["confianca"]?.GetValue<decimal>() ?? -1;
        if (confidence is < 0 or > 1) throw new ToolException("confianca deve estar entre 0 e 1.");
        var sources = args["fontes"] as JsonArray;
        if (sources == null || sources.Count == 0 || sources.Any(s => s is not JsonObject source
                || Text(source, "fonte") == null || !DateOnly.TryParse(Text(source, "data_verificacao"), out _)))
            throw new ToolException("Informe ao menos uma fonte com data_verificacao.");

        var categories = Strings(data, "categorias");
        var configured = await db.QueryAsync(
            "SELECT nome, tipo FROM curador_fornecedores.categorias WHERE nome = ANY(@n)", ct, ("n", categories));
        if (configured.Count != categories.Distinct().Count())
            throw new ToolException("Categoria não configurada. Use listar_categorias.");

        var served = await ServedCitiesAsync(args, configured.Any(c => (string?)c["tipo"] == "comercio"), ct);
        var payload = (JsonObject)data.DeepClone();
        payload["cidades_atendidas"] = served;
        payload["fontes"] = sources.DeepClone();
        // Contato de MEI pode ser dado pessoal: a tela de aprovação destaca para revisão (LGPD).
        var mei = await db.QueryAsync(
            "SELECT 1 AS ok FROM curador_fornecedores.estabelecimentos WHERE cnpj = @c AND mei", ct, ("c", value));
        payload["mei"] = identifierType == "cnpj" && mei.Count > 0;

        var existing = await db.QueryAsync(
            "SELECT status FROM curador_fornecedores.propostas WHERE chave = @k", ct, ("k", key));
        if (existing.Count == 1 && (string?)existing[0]["status"] != "pendente")
            return new { situacao = "ja_decidida", status = (string?)existing[0]["status"] };

        var registered = await db.QueryAsync(
            "SELECT 1 AS ok FROM public.platform_suppliers WHERE identifier_type = @t AND identifier = @v",
            ct, ("t", identifierType), ("v", value));
        if (registered.Count > 0) type = "atualizar";

        // Uma única proposta pendente por fornecedor: as seguintes são mescladas.
        var pending = await db.QueryAsync(
            """
            SELECT id, dados FROM curador_fornecedores.propostas
            WHERE status = 'pendente' AND identificador_tipo = @t AND identificador = @v
            """, ct, ("t", identifierType), ("v", value));
        var justification = Required(args, "justificativa");
        if (pending.Count == 1)
        {
            var merged = Merge((JsonObject)pending[0]["dados"]!, payload);
            await db.ExecuteAsync(
                """
                UPDATE curador_fornecedores.propostas
                SET dados = @d, justificativa = @j, confianca = @c WHERE id = @id AND status = 'pendente'
                """, ct, ("d", new Jsonb(merged.ToJsonString())), ("j", justification), ("c", confidence),
                ("id", Guid.Parse((string)pending[0]["id"]!)));
            return new { situacao = "proposta_atualizada" };
        }
        var inserted = await db.ExecuteAsync(
            """
            INSERT INTO curador_fornecedores.propostas
                (chave, tipo, identificador_tipo, identificador, dados, justificativa, confianca, lote_id)
            VALUES (@k, @tipo, @t, @v, @d, @j, @c, @l) ON CONFLICT DO NOTHING
            """, ct, ("k", key), ("tipo", type), ("t", identifierType), ("v", value),
            ("d", new Jsonb(payload.ToJsonString())), ("j", justification), ("c", confidence), ("l", batch.Id));
        return new { situacao = inserted == 1 ? "proposta_criada" : "ja_existente" };
    }

    private async Task<JsonArray> ServedCitiesAsync(JsonObject args, bool localCommerce, CancellationToken ct)
    {
        var headquarters = Text((JsonObject)args["dados"]!, "cidade_sede_ibge");
        var result = new JsonArray();
        foreach (var item in (args["cidades_atendidas"] as JsonArray ?? []).OfType<JsonObject>())
        {
            var code = Required(item, "codigo_ibge");
            var relation = Required(item, "relacao");
            if (relation is not ("sede" or "atendida" or "a_confirmar")) throw new ToolException("relacao inválida.");
            var city = await db.QueryAsync(
                "SELECT nome, uf FROM curador_fornecedores.cidades WHERE codigo_ibge = @c", ct, ("c", code));
            if (city.Count == 0) throw new ToolException($"Cidade {code} não está configurada.");
            // Comércio local só conta na própria cidade.
            if (localCommerce && code != headquarters) continue;
            var evidence = Text(item, "evidencia");
            if (relation == "atendida" && evidence == null) relation = "a_confirmar";
            result.Add(new JsonObject
            {
                ["codigo_ibge"] = code, ["nome"] = (string?)city[0]["nome"], ["uf"] = (string?)city[0]["uf"],
                ["relacao"] = relation, ["evidencia"] = evidence
            });
        }
        return result;
    }

    private async Task<object> PendingAsync(Batch batch, JsonObject args, CancellationToken ct)
    {
        var reason = Required(args, "motivo");
        if (reason is not ("autonomo_sem_cnpj" or "cnae_duvidoso" or "atendimento_a_confirmar" or "dados_conflitantes" or "lgpd" or "outro"))
            throw new ToolException("motivo inválido.");
        var inserted = await db.ExecuteAsync(
            """
            INSERT INTO curador_fornecedores.pendencias (chave, motivo, descricao, referencia, fontes, lote_id)
            VALUES (@k, @m, @d, @r, @f, @l) ON CONFLICT (chave) DO NOTHING
            """, ct, ("k", Required(args, "chave_idempotencia")), ("m", reason), ("d", Required(args, "descricao")),
            ("r", new Jsonb(args["referencia"]?.ToJsonString() ?? "null")),
            ("f", new Jsonb(args["fontes"]?.ToJsonString() ?? "[]")), ("l", batch.Id));
        return new { situacao = inserted == 1 ? "pendencia_registrada" : "ja_existente" };
    }

    private async Task<object> FinishAsync(Batch batch, JsonObject args, CancellationToken ct)
    {
        if (Required(args, "cidade_ibge") != batch.CityCode || Required(args, "grupo") != batch.Group)
            throw new ToolException("Cidade ou grupo diferente do lote desta sessão.");
        await db.ExecuteAsync(
            "UPDATE curador_fornecedores.lotes SET resumo = @r, atualizado_em = now() WHERE id = @id",
            ct, ("r", new Jsonb(args.ToJsonString())), ("id", batch.Id));
        return new { situacao = "lote_concluido" };
    }

    public static string NormalizeIdentifier(string? value) =>
        value == null ? "" : NotAlphanumeric().Replace(value.ToUpperInvariant(), "");

    [GeneratedRegex("[^A-Z0-9]")]
    private static partial Regex NotAlphanumeric();

    // CNPJs novos têm letras nas 12 primeiras posições.
    [GeneratedRegex("^[A-Z0-9]{12}[0-9]{2}$")]
    private static partial Regex Cnpj();

    private static string Required(JsonObject args, string name) =>
        Text(args, name) ?? throw new ToolException($"{name} é obrigatório.");
}
