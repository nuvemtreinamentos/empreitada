# Catálogo de produtos e curador

Um catálogo único para todos os usuários, alimentado pelo SINAPI. Os materiais das obras ficam numa lista separada, que o curador verifica a cada execução.

## Configuração

1. Execute `supabase/bootstrap_api.sql` no SQL Editor do Supabase configurado no `.env`.
2. Configure na API:
   - `Catalog:AdminUserIds`: UUIDs dos administradores no Supabase, separados por vírgula. Vazio, ninguém altera o catálogo.
   - `Claude:CatalogCurator:AgentId` e `Claude:CatalogCurator:EnvironmentId`: agente e ambiente publicados a partir de `agents/` e `environments/`.
   - `Claude:CatalogCurator:ApiKey` (opcional; sem ela, usa `ANTHROPIC_API_KEY`).
3. Importe o SINAPI: baixe o `SINAPI-AAAA-MM-formato-xlsx.zip` no site da Caixa e envie em `POST /api/catalog/sinapi/import` (multipart, campo `file`). Cada insumo do tipo material vira um produto; reimportar não duplica.

## Atualização automática do SINAPI

A API verifica o SINAPI 30 segundos após iniciar e depois a cada 24 horas. Se houver um mês mais novo que o importado (olhando até 4 meses para trás), baixa da Caixa e importa. Só funciona com a API ligada; várias instâncias fariam a verificação em paralelo.

- `Catalog:SinapiSync:Enabled` (padrão `true`) e `Catalog:SinapiSync:IntervalHours` (padrão `24`).
- O resultado e o aviso de catálogo desatualizado (mais de 45 dias após o fim do último mês importado) aparecem só nos logs e em `GET /api/catalog/sinapi/sync`, exclusivo do administrador. Usuários comuns não recebem nenhum aviso.
- Se a Caixa bloquear o download, o envio manual do zip continua disponível.
- Uma correção republicada de um mês já importado não é detectada; envie o zip manualmente.

## Endpoints (`/api/catalog`)

| Método e rota | Uso | Administrador |
|---|---|---|
| `GET products?query=&uf=SP&page=1` | listagem paginada, usada na tela Catálogo de Produtos | não |
| `GET sinapi?uf=SP` | preços SINAPI por UF | não |
| `POST sinapi/import` | importar o SINAPI manualmente | sim |
| `GET sinapi/sync` | situação da atualização automática | sim |
| `POST curator/runs`, `GET curator/runs/current` | executar o curador e acompanhar | sim |
| `GET proposals`, `POST proposals/{id}/approve` ou `reject` | revisar propostas | sim |
| `GET pendings` | pendências do curador | sim |

## Ainda não implementado

Coleta de preços, rotina mensal, cotações com fornecedores (previstas via WhatsApp) e tela de administração.
