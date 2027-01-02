using Microsoft.Extensions.Configuration;
using Npgsql;

namespace BuildTrack.SupplierCurator;

/// <summary>Configuração própria, lida de variáveis CURADOR_FORNECEDORES_*; nada é herdado de outros agentes.</summary>
public class CuratorOptions
{
    public const string Agent = "curador-fornecedores";
    public const string Model = "claude-haiku-5-5";

    public bool Enabled { get; init; }
    public string ApiKey { get; init; } = "";
    public string AgentId { get; init; } = "";
    public string EnvironmentId { get; init; } = "";
    public const string AgentRole = "curador_agente";
    public const string ApprovalRole = "curador_aprovacao";

    /// <summary>A mesma conexão do sistema; o acesso é limitado pelo papel assumido em <see cref="Db"/>.</summary>
    public string Database { get; init; } = "";
    public int BatchLimitCents { get; init; } = 100;
    public int MonthlyLimitCents { get; init; } = 500;
    public int PollSeconds { get; init; } = 5;
    public int BatchTimeoutMinutes { get; init; } = 30;
    public IReadOnlySet<Guid> AdminUserIds { get; init; } = new HashSet<Guid>();

    public static CuratorOptions From(IConfiguration configuration)
    {
        string Value(string name) => configuration[$"CURADOR_FORNECEDORES_{name}"]?.Trim() ?? "";
        int Number(string name, int fallback) => int.TryParse(Value(name), out var n) && n > 0 ? n : fallback;
        return new CuratorOptions
        {
            Enabled = Value("ENABLED").Equals("true", StringComparison.OrdinalIgnoreCase),
            ApiKey = Value("API_KEY"),
            AgentId = Value("AGENT_ID"),
            EnvironmentId = Value("ENVIRONMENT_ID"),
            Database = SystemDatabase(configuration),
            BatchLimitCents = Number("LIMITE_LOTE_CENTAVOS", 100),
            MonthlyLimitCents = Number("LIMITE_MENSAL_CENTAVOS", 500),
            PollSeconds = Number("POLL_SEGUNDOS", 5),
            BatchTimeoutMinutes = Number("TIMEOUT_LOTE_MINUTOS", 30),
            AdminUserIds = Value("ADMIN_USER_IDS")
                .Split([',', ';'], StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
                .Select(value => Guid.TryParse(value, out var id) ? id : Guid.Empty)
                .Where(id => id != Guid.Empty).ToHashSet()
        };
    }

    // Mesma regra da API, repetida aqui para o módulo não depender de outros projetos.
    private static string SystemDatabase(IConfiguration configuration)
    {
        var configured = configuration.GetConnectionString("DefaultConnection");
        if (!string.IsNullOrWhiteSpace(configured)) return configured;

        var password = configuration["DB_PASSWORD"];
        if (string.IsNullOrWhiteSpace(password)
            || !Uri.TryCreate(configuration["SUPABASE_URL"], UriKind.Absolute, out var url)) return "";
        return new NpgsqlConnectionStringBuilder
        {
            Host = $"db.{url.Host}", Port = 5432, Database = "postgres",
            Username = "postgres", Password = password, SslMode = SslMode.Require
        }.ConnectionString;
    }

    /// <summary>Nomes das variáveis que faltam para o worker executar.</summary>
    public IReadOnlyList<string> MissingForWorker() => new[]
    {
        ("CURADOR_FORNECEDORES_API_KEY", ApiKey), ("CURADOR_FORNECEDORES_AGENT_ID", AgentId),
        ("CURADOR_FORNECEDORES_ENVIRONMENT_ID", EnvironmentId), ("DB_PASSWORD e SUPABASE_URL", Database)
    }.Where(item => item.Item2.Length == 0).Select(item => item.Item1).ToList();
}
