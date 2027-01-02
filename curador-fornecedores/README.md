# Curador de fornecedores

Agente que monta e atualiza, uma vez por mês, a lista de fornecedores da plataforma por cidade. Ele só propõe: um administrador aprova antes de algo chegar a `public.platform_suppliers`.

## Isolamento

| Item | Como é separado |
|---|---|
| Código | `apps/api/src/BuildTrack.SupplierCurator` não referencia outros projetos; o worker é um executável próprio |
| Claude | agente, environment, sessões e chave próprios; modelo `claude-haiku-5-5` |
| Ferramentas | lista fechada; outras são rejeitadas e gravadas em `curador_fornecedores.rejeicoes` |
| Banco | schema `curador_fornecedores`; conexão do sistema com `SET ROLE` para `curador_agente` (worker) ou `curador_aprovacao` (API e importador) |
| Custo | US$ 1 por lote (somando tentativas) e US$ 5 por mês; um lote por vez |
| Desligar | `CURADOR_FORNECEDORES_ENABLED=false` (padrão) |

A única alteração compartilhada é a API, que expõe `/api/supplier-curator` e a tela **Curadoria**. Ela não cria sessões do Claude nem recebe a chave do agente. Não há webhooks.

## Configuração

1. No Claude, crie de preferência um workspace separado, com limite de gasto e chave próprios.
2. Publique o environment e o agente com `ant apply` a partir de `environments/` e `agents/`.
3. No SQL Editor do Supabase, execute `supabase/bootstrap_api.sql` e depois `supabase/curador_fornecedores.sql`. Não há senhas novas: o curador usa `DB_PASSWORD` e `SUPABASE_URL` (ou `ConnectionStrings__DefaultConnection`), em conexão de sessão (porta 5432).
4. Preencha as variáveis `CURADOR_FORNECEDORES_*` no `.env` (veja `.env.example`). Em produção, não entregue `CURADOR_FORNECEDORES_API_KEY` ao processo da API.
5. Reinicie a API e, na tela **Curadoria**, cadastre as cidades.
6. Baixe os [dados abertos de CNPJ](https://dados.gov.br/dados/conjuntos-dados/cadastro-nacional-da-pessoa-juridica---cnpj) (`Cnaes`, `Municipios`, `Estabelecimentos*`, `Empresas*`, `Simples`) e importe:
   `npm run curador:worker -- import-cnpj C:\caminho\da\pasta`
7. Cadastre as categorias (os CNAEs precisam existir na tabela importada).
8. Inicie o worker: `npm run curador:worker` (uma instância).

Importe novamente o CNPJ ao cadastrar uma cidade nova.

## Funcionamento

- O worker cria a execução do mês automaticamente, assim que houver cidades e categorias. **Executar o mês atual** recoloca a execução na fila, incluindo lotes novos ou com falha.
- Cada lote (cidade × grupo) é uma sessão. Depois de uma reinicialização, o worker retoma a sessão gravada sem repetir chamadas já atendidas.
- Logs trazem agente, sessão, cidade, lote e custo.

## Limites conhecidos

- O worker tem a credencial principal do banco. O `SET ROLE` limita as consultas, mas não protege contra código que execute `RESET ROLE`.
- Não há ferramenta própria para CREA/CAU nem Google Places: o agente depende de `web_search` e `web_fetch`, sujeitos aos termos de cada site.
- O teto de gasto do Claude pode ser ultrapassado pelo custo da última requisição.
- O CNPJ é validado só no formato, não nos dígitos verificadores.
- A importação grava um estabelecimento por vez e pode demorar em cidades grandes.
- O documento de handoff citado no pedido não foi recebido.
