using BuildTrack.Infrastructure;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.IdentityModel.Protocols;
using Microsoft.IdentityModel.Protocols.OpenIdConnect;
using BuildTrack.Api.Security;
using System.Security;
using BuildTrack.Application.UserData;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Npgsql;

var builder = WebApplication.CreateBuilder(args);

// 1. Add Infrastructure (DbContext, Repositories, HTTP clients, Services)
builder.Services.AddInfrastructure(builder.Configuration);

// Curador de fornecedores: módulo isolado, com conexão própria criada somente quando usada.
builder.Services.AddSingleton(provider => BuildTrack.SupplierCurator.CuratorOptions.From(provider.GetRequiredService<IConfiguration>()));
builder.Services.AddSingleton(provider => new BuildTrack.SupplierCurator.ApprovalService(new BuildTrack.SupplierCurator.Db(
    provider.GetRequiredService<BuildTrack.SupplierCurator.CuratorOptions>().Database,
    BuildTrack.SupplierCurator.CuratorOptions.ApprovalRole)));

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
            OnChallenge = async context =>
            {
                context.HandleResponse();
                context.Response.StatusCode = 401;
                context.Response.Headers.WWWAuthenticate = "Bearer";
                await context.Response.WriteAsJsonAsync(new ProblemDetails
                {
                    Status = 401, Title = "Authentication required", Detail = "A valid Supabase user JWT is required."
                });
            },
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
        await context.Response.WriteAsJsonAsync(new ProblemDetails { Status = 403, Title = "Forbidden", Detail = "Dados indisponíveis para este usuário." });
    }
    catch (NotSupportedException exception)
    {
        app.Logger.LogWarning(exception, "Requested integration is unavailable.");
        context.Response.StatusCode = 503;
        await context.Response.WriteAsJsonAsync(new ProblemDetails { Status = 503, Title = "Integration unavailable", Detail = "Integração não configurada; nenhum resultado foi simulado." });
    }
    catch (DocumentConflictException)
    {
        context.Response.StatusCode = 409;
        await context.Response.WriteAsJsonAsync(new ProblemDetails { Status = 409, Title = "Document revision conflict", Detail = "Reload the document before saving." });
    }
    catch (Exception exception) when (exception is DbUpdateException or NpgsqlException)
    {
        var databaseError = exception as PostgresException ?? exception.InnerException as PostgresException;
        var missingSchema = databaseError?.SqlState is PostgresErrorCodes.UndefinedTable or PostgresErrorCodes.UndefinedColumn;
        app.Logger.LogWarning("Remote database operation failed ({ExceptionType}, SQLSTATE {SqlState}).",
            exception.GetType().Name, databaseError?.SqlState);
        context.Response.StatusCode = 503;
        var problem = new ProblemDetails
        {
            Status = 503,
            Title = missingSchema ? "Supabase schema required" : "Remote database unavailable",
            Detail = missingSchema
                ? "Execute the complete updated supabase/bootstrap_api.sql in the Supabase SQL Editor, then retry. Existing data was not deleted."
                : "Check the remote database configuration. No local fallback was used."
        };
        if (missingSchema) problem.Extensions["code"] = "SUPABASE_SCHEMA_REQUIRED";
        await context.Response.WriteAsJsonAsync(problem);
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

public partial class Program { }
