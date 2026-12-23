using BuildTrack.Infrastructure;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.IdentityModel.Protocols;
using Microsoft.IdentityModel.Protocols.OpenIdConnect;
using BuildTrack.Api.Security;
using System.Security;

var builder = WebApplication.CreateBuilder(args);

// Configure dynamic Supabase PostgreSQL connection string from DB_PASSWORD environment variable if present
var dbPassword = Environment.GetEnvironmentVariable("DB_PASSWORD") ?? builder.Configuration["DB_PASSWORD"];
if (!string.IsNullOrWhiteSpace(dbPassword))
{
    builder.Configuration["ConnectionStrings:DefaultConnection"] =
        $"Host=db.eogrxznevztlbipyibze.supabase.co;Port=5432;Database=postgres;Username=postgres;Password={dbPassword};SSL Mode=Require;Trust Server Certificate=true";
}

// 1. Add Infrastructure (DbContext, Repositories, HTTP clients, Services)
builder.Services.AddInfrastructure(builder.Configuration);

// 2. Add Controllers
builder.Services.AddControllers()
    .AddJsonOptions(options =>
    {
        options.JsonSerializerOptions.Converters.Add(new System.Text.Json.Serialization.JsonStringEnumConverter());
    });

// 3. Configure Supabase JWT Authentication
var supabaseUrl = builder.Configuration["SUPABASE_URL"] ?? builder.Configuration["Supabase:Url"];
var issuer = $"{supabaseUrl?.TrimEnd('/')}/auth/v1";
var jwksAddress = builder.Configuration["SUPABASE_JWKS_URL"] ?? $"{issuer}/.well-known/jwks.json";
if (!Uri.TryCreate(supabaseUrl, UriKind.Absolute, out var authority) || authority.Scheme != "https"
    || !Uri.TryCreate(jwksAddress, UriKind.Absolute, out var jwks) || jwks.Scheme != "https"
    || jwks.Host != authority.Host)
    throw new InvalidOperationException("Configure HTTPS Supabase URL and JWKS on the same host.");

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.MapInboundClaims = false;
        options.ConfigurationManager = new ConfigurationManager<OpenIdConnectConfiguration>(
            jwksAddress, new SupabaseJwksRetriever(issuer), new HttpDocumentRetriever { RequireHttps = true });
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuerSigningKey = true,
            ValidateIssuer = true,
            ValidIssuer = issuer,
            ValidateAudience = true,
            ValidAudience = "authenticated",
            ValidateLifetime = true,
            RequireExpirationTime = true,
            ValidAlgorithms = [SecurityAlgorithms.EcdsaSha256, SecurityAlgorithms.RsaSha256],
            ClockSkew = TimeSpan.FromSeconds(30)
        };
        options.Events = new JwtBearerEvents
        {
            OnTokenValidated = context =>
            {
                if (!Guid.TryParse(context.Principal?.FindFirst("sub")?.Value, out var id) || id == Guid.Empty)
                    context.Fail("Supabase subject must be a user UUID.");
                return Task.CompletedTask;
            }
        };
    });
builder.Services.AddAuthorization(options =>
    options.FallbackPolicy = new AuthorizationPolicyBuilder().RequireAuthenticatedUser().Build());

// 4. Configure Swagger
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(c =>
{
    c.SwaggerDoc("v1", new OpenApiInfo
    {
        Title = "BuildTrack API",
        Version = "v1",
        Description = "Clean Architecture Web API for construction project control, photo analysis, and procurement."
    });

    c.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Description = "Supabase JWT Bearer token: Bearer {token}",
        Name = "Authorization",
        In = ParameterLocation.Header,
        Type = SecuritySchemeType.ApiKey,
        Scheme = "Bearer"
    });

    c.AddSecurityRequirement(new OpenApiSecurityRequirement
    {
        {
            new OpenApiSecurityScheme
            {
                Reference = new OpenApiReference { Type = ReferenceType.SecurityScheme, Id = "Bearer" }
            },
            Array.Empty<string>()
        }
    });
});

// 5. CORS policy
builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowAll", policy =>
    {
        policy.AllowAnyOrigin()
              .AllowAnyMethod()
              .AllowAnyHeader();
    });
});

var app = builder.Build();
app.Use(async (context, next) =>
{
    try { await next(context); }
    catch (SecurityException exception)
    {
        app.Logger.LogWarning(exception, "Ownership check rejected the operation.");
        context.Response.StatusCode = 403;
        await context.Response.WriteAsJsonAsync(new { error = "Dados indisponíveis para este usuário." });
    }
    catch (NotSupportedException exception)
    {
        app.Logger.LogWarning(exception, "Requested integration is unavailable.");
        context.Response.StatusCode = 503;
        await context.Response.WriteAsJsonAsync(new { error = "Integração não configurada; nenhum resultado foi simulado." });
    }
});

// Always enable Swagger for testing & API documentation
app.UseSwagger();
app.UseSwaggerUI(c =>
{
    c.SwaggerEndpoint("/swagger/v1/swagger.json", "BuildTrack API v1");
    c.RoutePrefix = "swagger";
});

app.UseCors("AllowAll");
app.UseAuthentication();
app.UseAuthorization();

app.MapGet("/", () => Results.Redirect("/swagger/index.html")).AllowAnonymous();
app.MapGet("/swagger", () => Results.Redirect("/swagger/index.html")).AllowAnonymous();

app.MapControllers();

app.Run();
