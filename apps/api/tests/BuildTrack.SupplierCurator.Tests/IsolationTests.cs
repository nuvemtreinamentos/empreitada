using System.Text.Json;
using Microsoft.Extensions.Logging.Abstractions;
using Npgsql;

namespace BuildTrack.SupplierCurator.Tests;

public sealed class PostgresFactAttribute : FactAttribute
{
    public PostgresFactAttribute()
    {
        if (string.IsNullOrEmpty(Environment.GetEnvironmentVariable("BUILDTRACK_TEST_POSTGRES")))
            Skip = "Defina BUILDTRACK_TEST_POSTGRES (Postgres descartável em 127.0.0.1:55437).";
    }
}

internal sealed class FakeSessions : IAgentSessions
{
    public List<int> Budgets { get; } = [];
    public List<ToolResult> Replies { get; } = [];
    public List<(string Id, bool Allow)> Confirmations { get; } = [];
    public Queue<SessionState> States { get; } = new();
    public Exception? Failure { get; set; }

    public Task<string> StartAsync(Guid batchId, string instruction, int budgetCents, CancellationToken ct)
    {
        if (Failure != null) throw Failure;
        Budgets.Add(budgetCents);
        return Task.FromResult("sesn_" + batchId.ToString("N"));
    }

    public Task<SessionState> ReadAsync(string sessionId, CancellationToken ct) => Task.FromResult(States.Dequeue());

    public Task ConfirmAsync(string sessionId, string toolUseId, bool allow, CancellationToken ct)
    {
        Confirmations.Add((toolUseId, allow));
        return Task.CompletedTask;
    }

    public Task ReplyAsync(string sessionId, string toolUseId, ToolResult result, CancellationToken ct)
    {
        Replies.Add(result);
        return Task.CompletedTask;
    }
}

public class IsolationTests : IAsyncLifetime
{
    private const string City = "3536307";
    private readonly string _name = "curador_" + Guid.NewGuid().ToString("N");
    private string? _server;
    private Db _admin = null!, _agent = null!, _approval = null!;

    public async Task InitializeAsync()
    {
        _server = Environment.GetEnvironmentVariable("BUILDTRACK_TEST_POSTGRES");
        if (string.IsNullOrEmpty(_server)) return;
        var target = new NpgsqlConnectionStringBuilder(_server);
        if (target.Host != "127.0.0.1" || target.Port != 55437)
            throw new InvalidOperationException("Use somente o Postgres descartável em 127.0.0.1:55437.");
        await using (var server = new Db(_server)) await server.ExecuteAsync($"CREATE DATABASE {_name}", default);
        _admin = new Db(Connection("postgres"));
        await _admin.ExecuteAsync(
            """
            CREATE SCHEMA auth; CREATE TABLE auth.users (id uuid PRIMARY KEY);
            CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS 'SELECT NULL::uuid';
            """, default);
        await Script("bootstrap_api.sql");
        await Script("curador_fornecedores.sql");
        await _admin.ExecuteAsync(
            $"""
            INSERT INTO curador_fornecedores.cidades (codigo_ibge, nome, uf) VALUES ('{City}', 'Cidade Teste', 'SP');
            INSERT INTO curador_fornecedores.categorias (nome, grupo, tipo) VALUES ('Cimento', 'Materiais', 'material');
            """, default);
        _agent = new Db(Connection("postgres"), CuratorOptions.AgentRole);
        _approval = new Db(Connection("postgres"), CuratorOptions.ApprovalRole);
    }

    public async Task DisposeAsync()
    {
        if (string.IsNullOrEmpty(_server)) return;
        await _admin.DisposeAsync();
        await _agent.DisposeAsync();
        await _approval.DisposeAsync();
        NpgsqlConnection.ClearAllPools();
        await using var server = new Db(_server);
        await server.ExecuteAsync($"DROP DATABASE {_name} WITH (FORCE)", default);
    }

    private string Connection(string user) =>
        new NpgsqlConnectionStringBuilder(_server) { Database = _name, Username = user }.ConnectionString;

    private Task Script(string file) =>
        _admin.ExecuteAsync(File.ReadAllText(Path.Combine(AppContext.BaseDirectory, file)), default);

    private async Task<long> Count(string table) =>
        (long)(await _admin.QueryAsync($"SELECT count(*) AS n FROM {table}", default))[0]["n"]!;

    private CuratorRunner Runner(FakeSessions sessions, CuratorOptions? options = null) => new(
        _agent, sessions, Dispatcher(), options ?? new CuratorOptions { Enabled = true, PollSeconds = 1 },
        TimeProvider.System, NullLogger<CuratorRunner>.Instance);

    private ToolDispatcher Dispatcher() => new(_agent, NullLogger<ToolDispatcher>.Instance);

    private static JsonElement Input(object value) => JsonSerializer.SerializeToElement(value);

    private static ToolCall Call(string name, object input, bool ask = false) =>
        new(Guid.NewGuid().ToString("N"), name, Input(input), ask);

    private static SessionState Waiting(params ToolCall[] calls) => new(false, "requires_action", null, 10, calls, []);
    private static SessionState End(string reason = "end_turn", int cost = 20) => new(true, reason, null, cost, [], []);

    private static object Proposal() => new
    {
        chave_idempotencia = "11222333000181-cimento", tipo_alteracao = "criar",
        identificador = new { tipo = "cnpj", valor = "11.222.333/0001-81" },
        dados = new { nome = "Depósito Central", cidade_sede_ibge = City, categorias = new[] { "Cimento" } },
        cidades_atendidas = new[] { new { codigo_ibge = City, relacao = "sede" } },
        justificativa = "Fonte oficial", confianca = 0.9,
        fontes = new[] { new { fonte = "Receita", data_verificacao = "2026-01-01" } }
    };

    private static ToolCall Finish() => Call("concluir_lote",
        new { cidade_ibge = City, grupo = "Materiais", propostas_criadas = 1, propostas_atualizadas = 0, pendencias = 0 });

    [Fact]
    public void ModuleReferencesNoOtherBuildTrackAssembly() =>
        Assert.DoesNotContain(typeof(CuratorRunner).Assembly.GetReferencedAssemblies(),
            assembly => assembly.Name!.StartsWith("BuildTrack", StringComparison.Ordinal));

    [Fact]
    public void ServerDeniedCallsAreNeverReturnedForExecution()
    {
        static Dictionary<string, JsonElement> Event(object value) =>
            Input(value).EnumerateObject().ToDictionary(p => p.Name, p => p.Value.Clone());

        var state = ClaudeSessions.Interpret(
        [
            Event(new { type = "agent.custom_tool_use", id = "a", name = "concluir_lote", input = new { }, evaluated_permission = "deny" }),
            Event(new { type = "agent.custom_tool_use", id = "b", name = "listar_categorias", input = new { }, evaluated_permission = "ask" }),
            Event(new { type = "session.status_idle", stop_reason = new { type = "requires_action", event_ids = new[] { "a", "b" } } })
        ], 0);

        Assert.True(Assert.Single(state.Calls).NeedsConfirmation);
        Assert.False(state.Finished);
    }

    [PostgresFact]
    public async Task ForeignToolsAndForeignSessionsAreRejectedAndRecorded()
    {
        var sessions = new FakeSessions();
        sessions.States.Enqueue(Waiting(Call("propor_alteracao_produto", new { }), Call("salvar_materiais", new { }, ask: true)));
        sessions.States.Enqueue(Waiting(Finish()));
        sessions.States.Enqueue(End());
        await Runner(sessions).RunNextAsync(default);

        Assert.True(sessions.Replies[0].IsError);
        Assert.False(Assert.Single(sessions.Confirmations).Allow);
        var outside = await Dispatcher().ExecuteAsync("sesn_de_outro_agente", "x", "listar_categorias", Input(new { }), default);
        Assert.True(outside.IsError);
        Assert.Equal(3, await Count("curador_fornecedores.rejeicoes"));
    }

    [PostgresFact]
    public async Task DatabaseRolesCannotReachTablesOutsideTheirScope()
    {
        string[] forbidden =
        [
            "SELECT * FROM public.projects", "SELECT * FROM public.suppliers", "SELECT * FROM public.catalog_products",
            "SELECT * FROM public.user_data_documents", "DELETE FROM public.platform_suppliers",
            "DELETE FROM curador_fornecedores.propostas", "UPDATE public.catalog_products SET category = 'x'"
        ];
        foreach (var role in new[] { _agent, _approval })
            foreach (var sql in forbidden)
            {
                var error = await Assert.ThrowsAsync<PostgresException>(() => role.ExecuteAsync(sql, default));
                Assert.Equal(PostgresErrorCodes.InsufficientPrivilege, error.SqlState);
            }
        var write = await Assert.ThrowsAsync<PostgresException>(() => _agent.ExecuteAsync(
            "INSERT INTO public.platform_suppliers (identifier_type, identifier, name) VALUES ('cnpj', '1', 'x')", default));
        Assert.Equal(PostgresErrorCodes.InsufficientPrivilege, write.SqlState);
        await _agent.QueryAsync("SELECT nome FROM curador_fornecedores.categorias_catalogo", default);

        await Runner(new FakeSessions()).EnsureLeastPrivilegeAsync(default);
        var privileged = new CuratorRunner(_admin, new FakeSessions(), Dispatcher(), new CuratorOptions(),
            TimeProvider.System, NullLogger<CuratorRunner>.Instance);
        await Assert.ThrowsAsync<InvalidOperationException>(() => privileged.EnsureLeastPrivilegeAsync(default));
    }

    [PostgresFact]
    public async Task DisabledFlagExecutesNothing()
    {
        var sessions = new FakeSessions();

        Assert.False(await Runner(sessions, new CuratorOptions { Enabled = false }).RunNextAsync(default));

        Assert.Empty(sessions.Budgets);
        Assert.Equal(0, await Count("curador_fornecedores.execucoes"));
    }

    [PostgresFact]
    public async Task FailuresAreContainedAndRetriedOnlyThreeTimes()
    {
        var sessions = new FakeSessions { Failure = new HttpRequestException("indisponível") };
        var runner = Runner(sessions);

        for (var i = 0; i < 3; i++) Assert.True(await runner.RunNextAsync(default));
        Assert.False(await runner.RunNextAsync(default));

        var status = await _admin.QueryAsync("SELECT status FROM curador_fornecedores.execucoes", default);
        Assert.Equal("falhou", (string?)status[0]["status"]);

        await new ApprovalService(_approval).EnqueueAsync(DateTimeOffset.UtcNow, default);
        Assert.True(await runner.RunNextAsync(default));
    }

    [PostgresFact]
    public async Task BudgetsCapEachBatchAndPauseTheMonth()
    {
        await _admin.ExecuteAsync(
            "INSERT INTO curador_fornecedores.categorias (nome, grupo, tipo) VALUES ('Pintor', 'Serviços', 'servico')", default);
        var sessions = new FakeSessions();
        sessions.States.Enqueue(End("budget_reached", cost: 30));
        var runner = Runner(sessions, new CuratorOptions { Enabled = true, BatchLimitCents = 100, MonthlyLimitCents = 30 });

        Assert.True(await runner.RunNextAsync(default));
        Assert.False(await runner.RunNextAsync(default));

        Assert.Equal(30, Assert.Single(sessions.Budgets));
        var status = await _admin.QueryAsync("SELECT status FROM curador_fornecedores.execucoes", default);
        Assert.Equal("pausada_orcamento", (string?)status[0]["status"]);
    }

    [PostgresFact]
    public async Task MonthlyRunResumesAfterRestartAndOnlyApprovalWritesSuppliers()
    {
        var proposal = Call("propor_alteracao_fornecedor", Proposal());
        await _admin.ExecuteAsync(
            $"""
            INSERT INTO curador_fornecedores.estabelecimentos (cnpj, codigo_ibge, cnae_principal, mei)
            VALUES ('11222333000181', '{City}', '4744099', true)
            """, default);
        var first = new FakeSessions();
        first.States.Enqueue(Waiting(proposal));
        // Sem outro estado na fila, a leitura seguinte falha como uma queda do worker.
        await Runner(first).RunNextAsync(default);
        await _admin.ExecuteAsync("UPDATE curador_fornecedores.lotes SET status = 'executando'", default);

        var second = new FakeSessions();
        second.States.Enqueue(Waiting(proposal, Finish()));
        second.States.Enqueue(End());
        await Runner(second).RunNextAsync(default);
        Assert.False(await Runner(new FakeSessions()).RunNextAsync(default));

        Assert.Empty(second.Budgets);
        Assert.Equal(first.Replies[0], second.Replies[0]);
        Assert.Equal(1, await Count("curador_fornecedores.propostas"));
        Assert.Equal(1, await Count("curador_fornecedores.propostas WHERE dados->>'mei' = 'true'"));
        Assert.Equal(0, await Count("public.platform_suppliers"));

        var approval = new ApprovalService(_approval);
        var id = Guid.Parse((string)(await _admin.QueryAsync("SELECT id FROM curador_fornecedores.propostas", default))[0]["id"]!);
        Assert.True(await approval.DecideAsync(id, true, Guid.NewGuid(), default));
        Assert.False(await approval.DecideAsync(id, true, Guid.NewGuid(), default));
        var supplier = (await _admin.QueryAsync("SELECT identifier, headquarters_city, state FROM public.platform_suppliers", default))[0];
        Assert.Equal("11222333000181", (string?)supplier["identifier"]);
        Assert.Equal("Cidade Teste", (string?)supplier["headquarters_city"]);
        await approval.OverviewAsync(default);
    }

    [PostgresFact]
    public async Task ImportsOnlyActiveEstablishmentsOfConfiguredCities()
    {
        var folder = Directory.CreateTempSubdirectory().FullName;
        try
        {
            static string Line(params string[] fields) => string.Join(';', fields.Select(f => $"\"{f}\""));
            static string Establishment(string basic, string status, string town, string uf)
            {
                var row = Enumerable.Repeat("", 30).ToArray();
                (row[0], row[1], row[2], row[5], row[11], row[19], row[20]) = (basic, "0001", "81", status, "4744099", uf, town);
                return Line(row);
            }
            File.WriteAllText(Path.Combine(folder, "F.K.CNAECSV"), Line("4744099", "Comércio varejista"));
            File.WriteAllText(Path.Combine(folder, "F.K.MUNICCSV"), Line("9999", "CIDADE TESTE"));
            File.WriteAllLines(Path.Combine(folder, "K.ESTABELE"),
            [
                Establishment("11111111", "02", "9999", "SP"), Establishment("22222222", "08", "9999", "SP"),
                Establishment("33333333", "02", "9999", "MG")
            ]);

            var result = await new CnpjImporter(_approval).ImportAsync(folder, default);

            Assert.Equal((1, 1), (result.Cnaes, result.Establishments));
            Assert.Empty(result.CitiesNotFound);
        }
        finally { Directory.Delete(folder, true); }
    }
}
