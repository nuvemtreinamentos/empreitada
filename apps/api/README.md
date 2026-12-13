# BuildTrack API (.NET 8 Clean Architecture)

Backend Web API built with .NET 8, C#, and ASP.NET Core following Clean Architecture principles.

## Architecture

- **BuildTrack.Domain**: Enterprise entities, enums, aggregate roots (Project, Milestone, BaselinePriceList, SitePhoto, PhotoAnalysis, BomItem, Supplier, Crew).
- **BuildTrack.Application**: Business use cases, DTOs, service interfaces (`ILlmProvider`, `IDetector`, `IMessageChannel`, `IApplicationDbContext`).
- **BuildTrack.Infrastructure**: EF Core with Npgsql, Ollama Qwen3-VL client, YOLO microservice client, Email & WhatsApp message channels, Supabase JWT auth.
- **BuildTrack.Api**: RESTful controllers, Swagger documentation, middleware pipeline.
- **BuildTrack.Tests**: Unit and integration test suite.

## Running Locally

```bash
# From apps/api
dotnet restore
dotnet build
dotnet test
dotnet run --project src/BuildTrack.Api
```

Swagger UI will be available at: `http://localhost:5000/swagger`
