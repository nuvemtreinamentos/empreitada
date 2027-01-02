using Microsoft.Extensions.Configuration;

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
    /// <summary>Conexão do papel curador_agente (worker).</summary>
    public string AgentDatabase { get; init; } = "";
    /// <summary>Conexão do papel curador_aprovacao (API e importador).</summary>
    public string ApprovalDatabase { get; init; } = "";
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
            AgentDatabase = Value("DB"),
            ApprovalDatabase = Value("DB_APROVACAO"),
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

    /// <summary>Nomes das variáveis que faltam para o worker executar.</summary>
    public IReadOnlyList<string> MissingForWorker() => new[]
    {
        ("API_KEY", ApiKey), ("AGENT_ID", AgentId), ("ENVIRONMENT_ID", EnvironmentId), ("DB", AgentDatabase)
    }.Where(item => item.Item2.Length == 0).Select(item => "CURADOR_FORNECEDORES_" + item.Item1).ToList();
}
