# BuildTrack API (.NET 8 Clean Architecture)

Backend Web API built with .NET 8, C#, and ASP.NET Core following Clean Architecture principles.

## Architecture

- **BuildTrack.Domain**: Enterprise entities, enums, aggregate roots (Project, Milestone, BaselinePriceList, SitePhoto, PhotoAnalysis, MaterialItem, Supplier, Crew).
- **BuildTrack.Application**: Business use cases, DTOs, service interfaces (`ILlmProvider`, `IDetector`, `IMessageChannel`, `IApplicationDbContext`).
- **BuildTrack.Infrastructure**: EF Core with Npgsql, Claude API client (official `Anthropic` SDK), YOLO microservice client, Email & WhatsApp message channels, Supabase JWT auth.
- **BuildTrack.Api**: RESTful controllers, Swagger documentation, middleware pipeline.
- **BuildTrack.Tests**: Unit and integration test suite.

## Running Locally

```powershell
# From the repository root
dotnet test .\apps\api\tests\BuildTrack.Tests\BuildTrack.Tests.csproj
dotnet run --project .\apps\api\src\BuildTrack.Api --urls http://localhost:5000
```

Swagger UI will be available at: `http://localhost:5000/swagger`

## IA: API da Claude

A leitura de projetos (Lista de Materiais) e a análise de fotos usam a
[API da Claude](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/csharp),
chamada somente pelo backend, em rotas que exigem JWT. Os textos, plantas e fotos
enviados para análise **saem do servidor e são processados pela Anthropic**.
Se a chamada falhar, nada é inventado: a interface mostra o erro.

Configuração (`appsettings.json`, seção `Claude`, ou variáveis `Claude__*`):
`MaxTokens`, `TimeoutSeconds`, `MaxRetries`. O modelo é fixo em
`claude-haiku-5-5` para todos os agentes e chamadas; a configuração não o altera.

### Credencial

O SDK usa `ANTHROPIC_API_KEY` do ambiente do processo da API; sem ela, usa
`ANTHROPIC_AUTH_TOKEN`, variáveis de Workload Identity Federation ou o perfil
criado por `ant auth login`
([precedência](https://platform.claude.com/docs/en/manage-claude/authentication)).

**Desenvolvimento no Windows com login (sem API key):** a API roda no Windows e
não enxerga o login feito dentro do WSL. Instale o `ant` no Windows:

1. Baixe `ant_<versão>_windows_amd64.zip` em
   [anthropics/anthropic-cli releases](https://github.com/anthropics/anthropic-cli/releases)
   e extraia `ant.exe` em uma pasta do `PATH`.
2. No PowerShell, **com o mesmo usuário que executa a API**: `ant auth login` e
   `ant auth status`. O perfil fica em `%APPDATA%\Anthropic`.
3. Garanta que `ANTHROPIC_API_KEY` não esteja definida (ela teria prioridade) e
   reinicie a API.

**Com API key:** crie a chave no console da Anthropic e defina-a apenas no
ambiente do backend (`$env:ANTHROPIC_API_KEY = '...'`) antes de iniciar a API.
Nunca use variáveis `VITE_*`, commits ou logs.

**Produção:** o login pessoal do CLI é para uso interativo em uma máquina de
desenvolvimento, não para um servidor. Use
[Workload Identity Federation](https://platform.claude.com/docs/en/manage-claude/authentication)
(credenciais de curta duração) quando o ambiente oferecer um provedor de
identidade; caso contrário, uma API key própria do serviço em um cofre de segredos.

### Extração de materiais (leitura local, Claude só como reserva)

Cada PDF é lido primeiro no próprio servidor, pela camada de texto (PdfPig), sem custo de tokens:

| Conteúdo | Conferência antes de aceitar |
| --- | --- |
| Lista de Materiais (elétrica/hidráulica) | numeração dos itens em sequência |
| Resumo de aço das pranchas | peso total por categoria e peso por bitola |
| Resumo de materiais (concreto, forma, EPS) | soma dos pisos e das nervuras |
| Anotações de estacas | somente o formato conhecido |
| Legenda de revestimentos (interiores) | códigos em sequência e quadro igual em todas as pranchas |

A Claude é chamada (uma requisição à Messages API por arquivo, sem agente nem sessão) quando
uma conferência falha, há quadros em formato desconhecido, o PDF não tem texto ou o arquivo é
imagem. PDFs com texto enviam só o texto. O modelo vem de `Claude:MaterialExtractor:Model`
e o log registra `inputTokens` e `outputTokens` de cada arquivo.

- `POST /api/material-list/extractions`: multipart com `files`, `categories`, `projectName`,
  `typology`, `totalAreaM2`, `floorsCount` e `draftId` (obra mantida apenas nos dados do
  usuário, para separar o histórico de arquivos já extraídos); responde 202 com o `id` do trabalho.
- `GET /api/material-list/extractions/{id}`: andamento e, ao final, o relatório validado.
- Limites: 20 arquivos, 100 MB no total; PDF, PNG, JPEG ou WEBP (não aceita DWG/DXF).
  O frontend divide envios maiores em vários trabalhos.

Limitações: a leitura local cobre os layouts das tabelas acima; quantidades que existem só no
desenho (contagem de símbolos, medidas) ou em outras anotações de uma prancha resolvida
localmente não são extraídas. O fallback não foi testado com a Claude real.
A pasta `extrator-de-materiais-de-obra/` descreve o agente usado anteriormente.

## Inicializar Supabase vazio ou parcial

Abra `supabase/bootstrap_api.sql`, copie **o arquivo inteiro** e execute no SQL
Editor do projeto como administrador. Não execute apenas a migração de ownership:
ela pressupõe tabelas base e por isso falha com `relation public.organizations does not exist`.

Execute-o novamente após atualizar o código: a API não altera o schema sozinha, e um
banco atrasado gera erros como `relation "public.material_extraction_units" does not exist`.
Se o banco ainda tiver a tabela `bom_items`, execute antes
`supabase/migrations/20261225000001_rename_bom_schema.sql` para preservar os dados.

O bootstrap é gerado do `ApplicationDbContext`, não de uma cópia manual do schema.
Cria as 18 tabelas, colunas, chaves/índices do modelo, ownership e RLS. É transacional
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
3. Sem essas configurações: a API falha com erro explícito. Hosts locais e loopback
   são rejeitados; não há fallback para PostgreSQL local ou banco em memória.

O .NET **não lê `.env` automaticamente**. Coloque a opção escolhida no arquivo
local ignorado `C:\nuvem\empreitada\.env`, carregue somente as chaves abaixo no
processo do backend e reinicie. Exemplo em PowerShell, na raiz do repositório:

```powershell
foreach ($line in Get-Content -LiteralPath 'C:\nuvem\empreitada\.env') {
  if ($line -match '^\s*(SUPABASE_URL|SUPABASE_JWKS_URL|SUPABASE_PUBLISHABLE_KEY|DB_PASSWORD|ConnectionStrings__DefaultConnection)\s*=\s*(.*)$') {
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

## Documentos remotos e arquivos privados

Operações que usam `IApplicationDbContext` persistem no PostgreSQL **remoto**:
organizações/membros, obras/etapas/tarefas, preços/itens, metadados de fotos/análises,
Lista de Materiais, fornecedores/cotações, profissões/equipe/alocações e rascunhos de mensagens.
Contratos, snapshots e relatórios de extração também persistem em `user_data_documents`,
sob chaves internas `server:` que o endpoint público não lista nem modifica.
Nenhum desses serviços usa armazenamento estático de dados de negócio.
Clima e resultados de scraping são consultas transitórias.

Os documentos preservam a string original inteira (JSON, texto, booleanos etc.),
sem converter os DTOs ricos do frontend para o modelo antigo de obras. Todas as
rotas exigem JWT Supabase; o dono é sempre o `sub` autenticado, nunca o payload.

- `GET /api/user-data`: array `{key,value,revision}`, excluindo `server:`.
- `PUT /api/user-data`: `{key,value,expectedRevision?:string|null}` retorna
  `{key,value,revision}`. `null` cria somente se ausente. Revisão desatualizada
  retorna 409; repetir exatamente o valor atual é idempotente.
- `DELETE /api/user-data?key=...&expectedRevision=...`: 204 apenas para a revisão
  exata; ausente/desatualizada retorna 409. Chaves: 1–256 caracteres; valor:
  até 10 MiB UTF-8. Erros de validação/conflito usam ProblemDetails.
- `POST /api/user-files`: `{dataUrl}` em base64 retorna `{reference,url}`.
- `POST /api/user-files/resolve`: `{references:[...]}` retorna
  `[{reference,url}]`, até 100 referências por requisição.

Arquivos: até 20 MiB; PNG/JPEG/WebP, PDF, texto/CSV, ZIP, octet-stream e CAD DWG/DXF.
O backend faz upload binário no bucket privado `buildtrack-private` usando
**o JWT do usuário e `SUPABASE_PUBLISHABLE_KEY` como apikey**, nunca service/secret
key. Configure essa variável no ambiente **do backend**. A referência durável é
`supabase-file:<useruuid>/<objectuuid>.<ext>`; o frontend deve persistir somente
essa referência, não base64 ou URLs assinadas. URLs expiram em 15 minutos; resolva
novamente para exibição. Referência de outro dono retorna 403. Configuração ausente
ou indisponibilidade retorna 503; resposta upstream malsucedida retorna 502,
sem URL fictícia ou fallback. Se o upload ocorrer e a assinatura falhar, a API
retorna erro; ela não apaga o objeto ou inventa uma URL.

**Migração obrigatória:** execute novamente o arquivo completo
`supabase/bootstrap_api.sql` no SQL Editor, após revisão. Ele adiciona documentos,
índice único por dono/chave, bucket privado e políticas Storage por prefixo de
usuário, sem apagar/backfill de dados. Um bucket existente com o mesmo ID e público
causa erro e rollback; não é convertido silenciosamente para privado.
O script não cria `storage.*`: Storage real do Supabase é necessário para arquivos.
Em PostgreSQL puro sem Storage, emite NOTICE e só inicializa as tabelas da API.
Registrar `storage_path` nas rotas antigas de fotos não faz upload automaticamente.

### Quarentena administrativa de dados legados

`POST /api/legacy-data/quarantine` exige JWT e recebe `{sourceKey,value}`.
Retorna somente `{sourceKey,confirmed:true}` após persistência; não há rota de
leitura, recuperação, edição ou importação. `value` preserva a string original
inteira, até 20 MiB UTF-8, e `sourceKey` até 512 caracteres. A chamada é idempotente
por submitter autenticado e hash do par original chave/valor.

`legacy_quarantines` é arquivo **administrativo privado**, não dados pertencentes
ao usuário que enviou: `owner_user_id` permanece NULL, `submitter_user_id` é somente
auditoria, e rótulos antigos de usuário na chave permanecem opacos. O EF não retorna
essas linhas para nenhum usuário; RLS restritiva `false` e revogação de privilégios
impedem acesso direto por `authenticated`/`anon`. A única exceção específica de
gravação no backend aceita INSERT ownerless com auditoria do JWT; proíbe alteração
ou exclusão e não afrouxa guards das entidades de negócio.

Depois de migrar suas próprias chaves para documentos remotos, o frontend pode
enviar chaves legadas sem dono/dono diferente para quarentena e removê-las do
navegador **somente** quando a confirmação chegar e a string local continuar
inalterada. Isso preserva os dados sem entregá-los ao primeiro login. Recuperação
futura exige administrador e verificação real de titularidade; não é automática.
Reexecute o bootstrap completo revisado para criar esse arquivo antes da migração.

## Validar o bootstrap localmente

Os testes PostgreSQL exigem um cluster **descartável** em `127.0.0.1:55437`,
usuário `postgres`, com o papel `authenticated` criado. Cada caso cria e remove
somente seu próprio banco temporário; os stubs de Auth e Storage existem
somente nesses bancos. Nunca use esse procedimento no Supabase real.

```powershell
$env:BUILDTRACK_TEST_POSTGRES = 'Host=127.0.0.1;Port=55437;Database=postgres;Username=postgres'
dotnet test .\apps\api\tests\BuildTrack.Tests\BuildTrack.Tests.csproj
```

Sem essa variável, os testes de PostgreSQL aparecem como skipped; os demais rodam.
Os casos cobrem execução dupla em banco vazio e com migrações históricas parciais,
consultas das 18 entidades EF, round-trip de enum/JSONB, RLS de dois usuários,
preservação de legados sem dono, rollback de coluna incompatível e bucket público.
`UserDataHttpPostgresTests` cobre a pipeline HTTP real via TestServer, documentos
persistidos entre dois hosts, conflitos de revisão e arquivos privados de dois
usuários. JWTs são assinados localmente somente no teste e validados pela mesma
autenticação de produção, com JWKS e HTTP Storage simulados por handlers do teste.
Não há bypass de autenticação em produção ou chamadas ao Supabase real.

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
