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
using BuildTrack.Application.UserData;
using BuildTrack.Infrastructure.Services.Storage;
using BuildTrack.Infrastructure.Persistence;
using BuildTrack.Infrastructure.Services.Catalog;
using BuildTrack.Infrastructure.Services.Detector;
using BuildTrack.Infrastructure.Services.Llm;
using BuildTrack.Infrastructure.Services.Materials;
using BuildTrack.Infrastructure.Services.Messaging;
using BuildTrack.Infrastructure.Services.Sinapi;
using BuildTrack.Infrastructure.Worker;
using BuildTrack.Infrastructure.Services.Weather;
using BuildTrack.Infrastructure.Security;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;

namespace BuildTrack.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(this IServiceCollection services, IConfiguration configuration)
    {
        services.AddHttpContextAccessor();
        services.AddScoped<ICurrentUser, CurrentUser>();
        services.AddScoped<UserDataRepository>();
        services.AddScoped<LegacyQuarantineWriter>();
        // Request logging would write signed download links, which grant access to the file.
        services.AddHttpClient<SupabaseFileStorage>(client => client.Timeout = TimeSpan.FromSeconds(60))
            .RemoveAllLoggers();
        services.AddTransient<IExtractionFileStore>(provider => provider.GetRequiredService<SupabaseFileStorage>());
        var connectionString = ResolveConnectionString(configuration);

        services.AddDbContext<ApplicationDbContext>(options =>
            options.UseNpgsql(connectionString));

        services.AddScoped<IApplicationDbContext>(provider => provider.GetRequiredService<ApplicationDbContext>());

        // HTTP Clients & External Services
        services.AddHttpClient<ILlmProvider, ClaudeLlmProvider>();
        services.AddHttpClient<IMaterialAgent, ClaudeMaterialAgent>();
        services.AddHttpClient<IMaterialModel, ClaudeMaterialModel>();
        services.AddScoped<IMaterialReader, HybridMaterialReader>();
        services.AddScoped<MaterialExtractionService>();
        services.AddScoped<AsyncMaterialExtractionService>();
        services.AddHostedService<MaterialExtractionWorker>();
        services.AddHttpClient<IDetector, YoloDetectorService>();
        services.AddMemoryCache();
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

        services.AddScoped<Services.Suppliers.SupplierDirectory>();

        // Catálogo único e agente curador (isolado do extrator de materiais)
        services.AddScoped<CatalogService>();
        services.AddScoped<CuratorTools>();
        services.AddHttpClient<ICuratorSession, ClaudeCuratorSession>();
        services.AddSingleton<CuratorRunner>();
        services.AddHttpClient(SinapiSyncService.HttpClientName, SinapiSyncService.Configure);
        services.AddSingleton(TimeProvider.System);
        services.AddSingleton<SinapiSyncService>();
        services.AddHostedService<SinapiSyncWorker>();

        return services;
    }

    public static string ResolveConnectionString(IConfiguration configuration)
    {
        var configured = configuration.GetConnectionString("DefaultConnection");
        if (!string.IsNullOrWhiteSpace(configured))
        {
            var connection = new NpgsqlConnectionStringBuilder(configured);
            if (string.IsNullOrWhiteSpace(connection.Host)) throw new InvalidOperationException("A remote database host is required.");
            foreach (var host in connection.Host.Split(','))
                if (host.Trim().TrimEnd('.').Equals("localhost", StringComparison.OrdinalIgnoreCase)
                    || host.Trim().TrimEnd('.').Equals("localhost.localdomain", StringComparison.OrdinalIgnoreCase)
                    || host.Trim().StartsWith('/') || host.Trim().StartsWith('\\')
                    || System.Net.IPAddress.TryParse(host.Trim(), out var ip) && (System.Net.IPAddress.IsLoopback(ip)
                        || ip.IsIPv4MappedToIPv6 && System.Net.IPAddress.IsLoopback(ip.MapToIPv4())
                        || ip.Equals(System.Net.IPAddress.Any) || ip.Equals(System.Net.IPAddress.IPv6Any)))
                    throw new InvalidOperationException("Local PostgreSQL is not supported; configure a remote Supabase database.");
            return connection.ConnectionString;
        }

        var password = configuration["DB_PASSWORD"];
        if (string.IsNullOrWhiteSpace(password))
            throw new InvalidOperationException("Configure remote ConnectionStrings__DefaultConnection or DB_PASSWORD and SUPABASE_URL. No local database fallback is available.");

        if (!Uri.TryCreate(configuration["SUPABASE_URL"], UriKind.Absolute, out var url)
            || url.Scheme != Uri.UriSchemeHttps || !url.Host.EndsWith(".supabase.co", StringComparison.OrdinalIgnoreCase))
            throw new InvalidOperationException("DB_PASSWORD requires a valid HTTPS SUPABASE_URL, or configure ConnectionStrings__DefaultConnection.");

        return new NpgsqlConnectionStringBuilder
        {
            Host = $"db.{url.Host}",
            Port = 5432,
            Database = "postgres",
            Username = "postgres",
            Password = password,
            SslMode = SslMode.Require
        }.ConnectionString;
    }
}
