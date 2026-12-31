# Catálogo de produtos e curador

Um catálogo único para todos os usuários, alimentado pelo SINAPI. Os materiais das obras ficam numa lista separada, que o curador verifica a cada execução.

## Configuração

1. Execute `supabase/bootstrap_api.sql` no SQL Editor do Supabase configurado no `.env`.
2. Configure na API:
   - `Catalog:AdminUserIds`: UUIDs dos administradores no Supabase, separados por vírgula. Vazio, ninguém altera o catálogo.
   - `Claude:CatalogCurator:AgentId` e `Claude:CatalogCurator:EnvironmentId`: agente e ambiente publicados a partir de `agents/` e `environments/`.
   - `Claude:CatalogCurator:ApiKey` (opcional; sem ela, usa `ANTHROPIC_API_KEY`).
3. Importe o SINAPI: baixe o `SINAPI-AAAA-MM-formato-xlsx.zip` no site da Caixa e envie em `POST /api/catalog/sinapi/import` (multipart, campo `file`). Cada insumo do tipo material vira um produto; reimportar não duplica.

## Endpoints (`/api/catalog`)

| Método e rota | Uso | Administrador |
|---|---|---|
| `GET products?query=&uf=SP&page=1` | listagem paginada, usada na tela Catálogo de Produtos | não |
| `GET sinapi?uf=SP` | preços SINAPI por UF | não |
| `POST sinapi/import` | importar o SINAPI | sim |
| `POST curator/runs`, `GET curator/runs/current` | executar o curador e acompanhar | sim |
| `GET proposals`, `POST proposals/{id}/approve` ou `reject` | revisar propostas | sim |
| `GET pendings` | pendências do curador | sim |

## Ainda não implementado

Coleta de preços, rotina mensal, cotações com fornecedores (previstas via WhatsApp), tela de administração e download automático do SINAPI.
