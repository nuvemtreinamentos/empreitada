# BuildTrack API (.NET 8 Clean Architecture)

Backend Web API built with .NET 8, C#, and ASP.NET Core following Clean Architecture principles.

## Architecture

- **BuildTrack.Domain**: Enterprise entities, enums, aggregate roots (Project, Milestone, BaselinePriceList, SitePhoto, PhotoAnalysis, BomItem, Supplier, Crew).
- **BuildTrack.Application**: Business use cases, DTOs, service interfaces (`ILlmProvider`, `IDetector`, `IMessageChannel`, `IApplicationDbContext`).
- **BuildTrack.Infrastructure**: EF Core with Npgsql, Ollama Qwen3-VL client, YOLO microservice client, Email & WhatsApp message channels, Supabase JWT auth.
- **BuildTrack.Api**: RESTful controllers, Swagger documentation, middleware pipeline.
- **BuildTrack.Tests**: Unit and integration test suite.

## Running Locally

```powershell
# From the repository root
dotnet test .\apps\api\tests\BuildTrack.Tests\BuildTrack.Tests.csproj
dotnet run --project .\apps\api\src\BuildTrack.Api --urls http://localhost:5000
```

Swagger UI will be available at: `http://localhost:5000/swagger`

## Inicializar Supabase vazio ou parcial

Abra `supabase/bootstrap_api.sql`, copie **o arquivo inteiro** e execute no SQL
Editor do projeto como administrador. Não execute apenas a migração de ownership:
ela pressupõe tabelas base e por isso falha com `relation public.organizations does not exist`.

O bootstrap é gerado do `ApplicationDbContext`, não de uma cópia manual do schema.
Cria as 16 tabelas, colunas, chaves/índices do modelo, ownership e RLS. É transacional
e idempotente, sem `DROP`, `DELETE` ou atribuição automática de donos. Colunas novas
em tabelas existentes permanecem nullable para preservar registros legados; somente
um novo identificador pode ser gerado se a tabela ainda não tiver `id`. Registros
sem dono continuam ocultos. FKs adicionadas usam `NOT VALID`: protegem novas
gravações sem apagar/reescrever possíveis referências legadas.

Tipos existentes compatíveis (ex.: `varchar`/`text` e precisão de `numeric`) são
preservados. Um tipo incompatível gera erro explícito e rollback, em vez de fazer
uma conversão destrutiva. Dados legados com campos obrigatórios ausentes precisam
ser revisados antes de receber um dono. O script não é uma migração universal para
schemas arbitrários nem cria tabelas do Auth: usa `auth.users` e `auth.uid()` do Supabase.

Para regenerar após alterar o modelo, a partir da raiz:

```powershell
dotnet run --project .\apps\api\tools\BuildTrack.Schema -- .\supabase\bootstrap_api.sql
```

O gerador não abre conexão com banco. Um teste compara o arquivo publicado com o
modelo atual. O EF usa nomes snake_case, enums textuais (`in_progress`, `whatsapp`)
e os nomes/tipos JSONB do schema histórico, inclusive `metadata` e `detected_elements`.

## Conectar a API ao PostgreSQL remoto

Prioridade de configuração:

1. `ConnectionStrings__DefaultConnection`: connection string **Npgsql**, obtida em
   Connect do Supabase (`Host=...;Port=...;Database=postgres;Username=...;Password=...;SSL Mode=Require`).
   Use o host/usuário/porta do pooler se a conexão direta IPv6 não estiver acessível.
2. `DB_PASSWORD` junto de `SUPABASE_URL`: monta a conexão direta ao projeto indicado
   pela URL, sem host hardcoded. Use a senha do banco, não publishable/secret key.
3. Sem essas configurações: PostgreSQL local em `localhost:54322`. Não há fallback
   para banco em memória se a conexão falhar.

O .NET **não lê `.env` automaticamente**. Coloque a opção escolhida no arquivo
local ignorado `C:\nuvem\empreitada\.env`, carregue somente as chaves abaixo no
processo do backend e reinicie. Exemplo em PowerShell, na raiz do repositório:

```powershell
foreach ($line in Get-Content -LiteralPath 'C:\nuvem\empreitada\.env') {
  if ($line -match '^\s*(SUPABASE_URL|SUPABASE_JWKS_URL|DB_PASSWORD|ConnectionStrings__DefaultConnection)\s*=\s*(.*)$') {
    $name = $Matches[1]
    $value = $Matches[2].Trim()
    if ($value.Length -ge 2 -and (($value.StartsWith('"') -and $value.EndsWith('"')) -or ($value.StartsWith("'") -and $value.EndsWith("'")))) {
      $value = $value.Substring(1, $value.Length - 2)
    }
    [Environment]::SetEnvironmentVariable($name, $value, 'Process')
  }
}
dotnet run --project .\apps\api\src\BuildTrack.Api --no-launch-profile --urls http://localhost:5000
```

Nunca coloque senha/secret key em variáveis `VITE_*`, commits ou logs. Health 200
comprova apenas HTTP; confirme persistência com uma chamada autenticada à API
de projetos depois de aplicar o bootstrap e configurar a conexão. A conexão
administrativa do backend pode contornar RLS no PostgreSQL; o EF também valida
ownership na aplicação. Clientes Supabase com papel `authenticated` usam RLS.

## O que persiste — e o que não persiste

Operações que usam `IApplicationDbContext` persistem no banco **configurado**:
organizações/membros, obras/etapas/tarefas, preços/itens, metadados de fotos/análises,
BOM, fornecedores/cotações, profissões/equipe/alocações e rascunhos de mensagens.
Registrar `storage_path` não faz upload do arquivo para Supabase Storage.

Contratos, snapshots e logs recentes de extração ainda usam dicionários em
memória por usuário e se perdem no reinício. Clima e resultados de scraping são
consultas transitórias. A interface principal ainda salva obras, precificação,
fornecedores, equipes, alojamentos e histórico fotográfico em `localStorage`
por usuário: aplicar SQL/configurar a API **não sincroniza esses caches para o
Supabase**. Para persistência remota dessas telas é necessária uma integração
dos CRUDs do frontend com a API, além de persistir os serviços em memória.

## Validar o bootstrap localmente

Os testes PostgreSQL exigem um cluster **descartável** em `127.0.0.1:55437`,
usuário `postgres`, com o papel `authenticated` criado. Cada caso cria e remove
somente seu próprio banco temporário; os stubs de `auth.users`/`auth.uid()` existem
somente nesses bancos. Nunca use esse procedimento no Supabase real.

```powershell
$env:BUILDTRACK_TEST_POSTGRES = 'Host=127.0.0.1;Port=55437;Database=postgres;Username=postgres'
dotnet test .\apps\api\tests\BuildTrack.Tests\BuildTrack.Tests.csproj
```

Sem essa variável, os testes de PostgreSQL aparecem como skipped; os demais rodam.
Os casos cobrem execução dupla em banco vazio e com migrações históricas parciais,
consultas das 16 entidades EF, round-trip de enum/JSONB, RLS de dois usuários,
preservação de legados sem dono e rollback de coluna incompatível.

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
