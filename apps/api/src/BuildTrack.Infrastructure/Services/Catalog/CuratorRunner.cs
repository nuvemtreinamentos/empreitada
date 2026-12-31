using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

namespace BuildTrack.Infrastructure.Services.Catalog;

public record CuratorRunStatus(string Status, string? SessionId, int ToolCalls, string? Summary, string? Error, DateTime StartedAt);

/// <summary>Uma execução por vez, em segundo plano. O estado fica em memória.</summary>
public class CuratorRunner(IServiceScopeFactory scopes, ILogger<CuratorRunner> logger)
{
    private const int MaxToolCalls = 300;
    private const string Instruction =
        "Execução de curadoria (não é a rotina mensal; não há lote). Verifique com listar_materiais_de_projetos "
        + "(apenas_sem_correspondencia=true) os materiais das obras ainda não tratados. Para cada um, procure no catálogo "
        + "e no SINAPI: se o produto já existe, use vincular_material; se deve entrar na lista única, use "
        + "propor_alteracao_catalogo com material_chave; se for ambíguo, registre pendência. Ao final, resuma o que fez.";

    private readonly object _gate = new();

    public CuratorRunStatus? Current { get; private set; }
    public Task Completion { get; private set; } = Task.CompletedTask;
    public TimeSpan PollInterval { get; set; } = TimeSpan.FromSeconds(3);

    public bool TryStart()
    {
        using (var scope = scopes.CreateScope())
            scope.ServiceProvider.GetRequiredService<ICuratorSession>().EnsureConfigured();
        lock (_gate)
        {
            if (Current?.Status == "executando") return false;
            Current = new CuratorRunStatus("executando", null, 0, null, null, DateTime.UtcNow);
            Completion = Task.Run(RunAsync);
            return true;
        }
    }

    private async Task RunAsync()
    {
        using var timeout = new CancellationTokenSource(TimeSpan.FromMinutes(30));
        try
        {
            using var scope = scopes.CreateScope();
            var session = scope.ServiceProvider.GetRequiredService<ICuratorSession>();
            var id = await session.StartAsync(Instruction, timeout.Token);
            Current = Current! with { SessionId = id };
            var answered = new HashSet<string>();
            while (true)
            {
                await Task.Delay(PollInterval, timeout.Token);
                var turn = await session.ReadAsync(id, timeout.Token);
                if (turn.Finished)
                {
                    Current = Current with
                    {
                        Status = turn.Error is null ? "concluido" : "falha", Summary = turn.Answer, Error = turn.Error
                    };
                    return;
                }

                var results = new List<CuratorToolResult>();
                foreach (var call in turn.Calls.Where(call => !answered.Contains(call.Id)))
                {
                    if (answered.Count >= MaxToolCalls)
                        throw new InvalidOperationException("Limite de chamadas de ferramentas atingido.");
                    // Um escopo por chamada: uma falha ao salvar não contamina as seguintes.
                    using var callScope = scopes.CreateScope();
                    var (content, isError) = await callScope.ServiceProvider.GetRequiredService<CuratorTools>()
                        .ExecuteAsync(call.Name, call.Input, timeout.Token);
                    results.Add(new CuratorToolResult(call.Id, content, isError));
                    answered.Add(call.Id);
                }
                if (results.Count == 0) continue;
                await session.SendAsync(id, results, timeout.Token);
                Current = Current with { ToolCalls = answered.Count };
            }
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Execução do curador de catálogo falhou.");
            Current = Current! with { Status = "falha", Error = "A execução falhou; consulte os logs da API." };
        }
    }
}
