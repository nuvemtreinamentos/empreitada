using BuildTrack.Application.BaselinePrices;
using BuildTrack.Application.Common.Interfaces;
using BuildTrack.Application.Contracts;
using BuildTrack.Application.Crews;
using BuildTrack.Application.Procurement;
using BuildTrack.Application.Projects;
using BuildTrack.Application.Reporting;
using BuildTrack.Application.Scheduling;
using BuildTrack.Application.SitePhotos;
using BuildTrack.Application.Snapshots;
using BuildTrack.Infrastructure.Persistence;
using BuildTrack.Infrastructure.Services.Detector;
using BuildTrack.Infrastructure.Services.Llm;
using BuildTrack.Infrastructure.Services.Messaging;
using BuildTrack.Infrastructure.Services.Weather;
using BuildTrack.Infrastructure.Security;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace BuildTrack.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(this IServiceCollection services, IConfiguration configuration)
    {
        services.AddHttpContextAccessor();
        services.AddScoped<ICurrentUser, CurrentUser>();
        var dbPassword = Environment.GetEnvironmentVariable("DB_PASSWORD") 
            ?? configuration["DB_PASSWORD"];

        string connectionString;
        if (!string.IsNullOrWhiteSpace(dbPassword))
        {
            connectionString = $"Host=db.eogrxznevztlbipyibze.supabase.co;Port=5432;Database=postgres;Username=postgres;Password={dbPassword};SSL Mode=Require;Trust Server Certificate=true";
        }
        else
        {
            connectionString = configuration.GetConnectionString("DefaultConnection") 
                ?? "Host=localhost;Port=54322;Database=postgres;Username=postgres;Password=postgres";
        }

        services.AddDbContext<ApplicationDbContext>(options =>
            options.UseNpgsql(connectionString));

        services.AddScoped<IApplicationDbContext>(provider => provider.GetRequiredService<ApplicationDbContext>());

        // HTTP Clients & External Services
        services.AddHttpClient<ILlmProvider, OllamaLlmProvider>();
        services.AddHttpClient<IDetector, YoloDetectorService>();
        services.AddHttpClient<WeatherService>(client => client.Timeout = TimeSpan.FromSeconds(20));
        services.AddHttpClient("HousingScraper")
            .ConfigurePrimaryHttpMessageHandler(() => new HttpClientHandler
            {
                AutomaticDecompression = System.Net.DecompressionMethods.All
            });

        // Messaging Channels
        services.AddScoped<IMessageChannel, EmailMessageChannel>();
        services.AddScoped<IMessageChannel, WhatsAppMessageChannel>();

        // Application Services & Engines
        services.AddScoped<IProjectService, ProjectService>();
        services.AddScoped<IPhotoAnalysisService, PhotoAnalysisService>();
        services.AddScoped<IBaselinePriceService, BaselinePriceService>();
        services.AddScoped<IProcurementService, ProcurementService>();
        services.AddScoped<ICriticalPathService, CriticalPathService>();
        services.AddScoped<IProcurementLeadTimeService, ProcurementLeadTimeService>();
        services.AddScoped<ICrewCapacityForecastService, CrewCapacityForecastService>();
        services.AddScoped<IWeeklyReportGenerator, WeeklyReportGenerator>();
        services.AddScoped<ISnapshotService, SnapshotService>();
        services.AddScoped<IContractService, ContractService>();

        return services;
    }
}
