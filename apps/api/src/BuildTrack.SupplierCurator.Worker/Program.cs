using BuildTrack.SupplierCurator;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

// Variáveis do .env da raiz; as já definidas no ambiente prevalecem.
var file = new Dictionary<string, string?>();
for (var folder = new DirectoryInfo(Directory.GetCurrentDirectory()); folder != null; folder = folder.Parent)
{
    var path = Path.Combine(folder.FullName, ".env");
    if (!File.Exists(path)) continue;
    foreach (var line in File.ReadAllLines(path))
    {
        var at = line.IndexOf('=');
        if (at <= 0) continue;
        var name = line[..at].Trim();
        if (name.StartsWith("CURADOR_FORNECEDORES_", StringComparison.Ordinal)
            || name is "DB_PASSWORD" or "SUPABASE_URL" or "ConnectionStrings__DefaultConnection")
            file[name.Replace("__", ":")] = line[(at + 1)..].Trim().Trim('"', '\'');
    }
    break;
}

var builder = Host.CreateApplicationBuilder(args);
var configuration = new ConfigurationBuilder().AddInMemoryCollection(file).AddEnvironmentVariables().Build();
var options = CuratorOptions.From(configuration);

if (!options.Enabled)
{
    Console.WriteLine("Curador de fornecedores desligado (CURADOR_FORNECEDORES_ENABLED). Nada foi executado.");
    return;
}

if (args is ["import-cnpj", var source])
{
    if (options.Database.Length == 0) throw new InvalidOperationException("Defina DB_PASSWORD e SUPABASE_URL.");
    await using var database = new Db(options.Database, CuratorOptions.ApprovalRole);
    var result = await new CnpjImporter(database).ImportAsync(source, CancellationToken.None);
    Console.WriteLine($"CNAEs: {result.Cnaes}. Estabelecimentos: {result.Establishments}.");
    if (result.CitiesNotFound.Count > 0)
        Console.WriteLine("Cidades não encontradas em Municipios: " + string.Join(", ", result.CitiesNotFound));
    return;
}

var missing = options.MissingForWorker();
if (missing.Count > 0) throw new InvalidOperationException("Defina: " + string.Join(", ", missing));

builder.Logging.ClearProviders().AddSimpleConsole(console => console.IncludeScopes = true);
builder.Services.AddSingleton(options);
builder.Services.AddSingleton(TimeProvider.System);
builder.Services.AddSingleton(_ => new Db(options.Database, CuratorOptions.AgentRole));
builder.Services.AddSingleton(_ => new HttpClient { Timeout = TimeSpan.FromSeconds(100) });
builder.Services.AddSingleton<IAgentSessions, ClaudeSessions>();
builder.Services.AddSingleton<ToolDispatcher>();
builder.Services.AddSingleton<CuratorRunner>();
builder.Services.AddHostedService<CuratorWorker>();
await builder.Build().RunAsync();

/// <summary>
/// Agendamento e fila próprios: um lote por vez (rode uma única instância). A execução do mês é criada
/// automaticamente e o pedido manual da API apenas a recoloca na fila.
/// </summary>
internal sealed class CuratorWorker(CuratorRunner runner, CuratorOptions options, ILogger<CuratorWorker> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        await runner.EnsureLeastPrivilegeAsync(stoppingToken);
        while (!stoppingToken.IsCancellationRequested)
        {
            var worked = false;
            try { worked = await runner.RunNextAsync(stoppingToken); }
            catch (Exception ex) when (!stoppingToken.IsCancellationRequested)
            {
                logger.LogError(ex, "Erro no ciclo. agente={Agent}", CuratorOptions.Agent);
            }
            if (!worked) await Task.Delay(TimeSpan.FromSeconds(Math.Max(options.PollSeconds, 30)), stoppingToken);
        }
    }
}
