using BuildTrack.Infrastructure.Services.Sinapi;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Hosting;

namespace BuildTrack.Infrastructure.Worker;

/// <summary>Sincroniza o SINAPI ao iniciar a API e depois a cada intervalo (24 h por padrão).</summary>
public class SinapiSyncWorker(SinapiSyncService sync, IConfiguration configuration) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        if (!configuration.GetValue("Catalog:SinapiSync:Enabled", true)) return;
        var interval = TimeSpan.FromHours(Math.Clamp(configuration.GetValue("Catalog:SinapiSync:IntervalHours", 24), 1, 168));
        try
        {
            await Task.Delay(TimeSpan.FromSeconds(30), stoppingToken);
            while (!stoppingToken.IsCancellationRequested)
            {
                await sync.RunAsync(stoppingToken);
                sync.Schedule(DateTime.UtcNow + interval);
                await Task.Delay(interval, stoppingToken);
            }
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested) { }
    }
}
