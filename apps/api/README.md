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

## Previsão climática da obra

`GET /api/weather/locations?city=São Paulo` busca cidades brasileiras no Open-Meteo.
`GET /api/weather/forecast?latitude=-23.55&longitude=-46.63` retorna hoje e amanhã
no fuso da localização, temperaturas (°C), chuva (mm e probabilidade), vento e
rajadas (km/h), com recomendações para concretagem, pintura, trabalho em altura
e calor. Chuva >= 5 mm ou probabilidade >= 60%, rajadas >= 40 km/h e máxima >=
32 °C geram avisos orientativos, não autorizações de segurança.

A linha de cada obra na lista interna consulta automaticamente a cidade/estado
do cadastro ao abrir, sem campos de cidade ou botão de consulta; atualiza a cada hora e na mudança de dia no fuso da
obra; não há previsão fictícia ou fallback para medições ausentes. Falhas do
provedor retornam 502/504 e são exibidas na interface.

Fonte: [Open-Meteo](https://open-meteo.com/), dados sob CC BY 4.0.
A API gratuita sem chave é restrita a uso **não comercial**, com limites de
10.000 chamadas/dia, 5.000/hora e 600/minuto. Antes de uso comercial, contratar
um plano e adaptar os endpoints/autenticação, ou usar outro provedor licenciado.
Consulte os [termos](https://open-meteo.com/en/terms). Não há garantia de
disponibilidade ou precisão; confirme condições locais com o responsável técnico.

Os endpoints climáticos também exigem JWT Supabase. Veja no README raiz os
requisitos de JWKS, propriedade por usuário e a migração RLS que precisa ser
aplicada por administrador antes de usar o banco existente.
