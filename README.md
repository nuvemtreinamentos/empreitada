# Nike-Inspired Training

I want to improve the layout of this web app: "nuvemtreinamentos/empreitada". Make it look like Nike's website.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/ba57a69a-fc0a-4968-aac0-d0a8c7f66889).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```

Para iniciar o frontend e a API C# juntos com um único comando, na raiz do
repositório:

```sh
pnpm start
```

O comando lê `.env` e `.env.local` da raiz e configura o processo da API. O frontend
usa a porta configurada pelo Vite e a API fica disponível em `http://localhost:5000`.
São aceitos os nomes modernos `SUPABASE_URL` e `SUPABASE_PUBLISHABLE_KEY`, além dos
nomes compatíveis `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`.
Antes de iniciar os processos, o comando valida a URL e a chave pública do Supabase
e a conexão configurada com o banco. Arquivo ausente ou valores de exemplo são
bloqueados na inicialização com uma mensagem no terminal, evitando que o sistema
publique uma configuração incompleta.

## Acesso interno e clima por obra

Configure `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` reais em um `.env`
local (não versionado), conforme `.env.example`, e reinicie o frontend.
Não há credenciais de fallback: configuração ausente ou inválida bloqueia o login.
A sessão armazenada só libera as telas após validação do token com o Supabase.

A home é pública e exclusiva para usuários deslogados. Obras, fornecedores,
precificação e detalhes operacionais exigem autenticação; Começar e a navegação
interna abrem o login. Usuários autenticados entram na lista de obras e o logo
retorna a ela. A perda da sessão oculta imediatamente as telas internas.

Hoje e amanhã aparecem em cada linha da lista de obras, sem precisar expandi-la.
A cidade e o estado do cadastro são usados automaticamente ao carregar a lista:
não há campo de cidade nem botão de consulta no clima. Se a localização faltar ou
for ambígua, a linha pede a correção do cadastro, sem inventar uma cidade.
Novas obras exigem cidade e estado. Sol, chuva e nuvem têm ícones grandes e coloridos.
A previsão atualiza diariamente e a
cada hora, com impactos orientativos disponíveis em “Impacto na obra”.
Consulte os limites e a licença do Open-Meteo em `apps/api/README.md`.

No cadastro de novas obras, a etapa 5 começa com dez etapas básicas, de estudo
de viabilidade até entrega e regularização, totalizando 100% na coluna
“% do custo total”. Nomes e percentuais são editáveis, com adição e remoção de etapas.
O total permanece visível e avisa quando diferir de 100%.
Ao **remover** uma etapa, os percentuais restantes são redistribuídos proporcionalmente
(`novo = peso / soma_restante × 100`, 2 casas, sobra pelos maiores restos), fechando em 100%;
se todos forem 0%, a divisão é igual. Adicionar (etapa entra com 0%) ou editar não redistribui.
O custo previsto de cada etapa é o orçamento da obra multiplicado pelo percentual;
etapas e custos são salvos no documento da obra no Supabase, sem novo schema.
Obras já cadastradas não recebem nem têm suas etapas substituídas por esse modelo.

## Isolamento por usuário

Os dados de negócio são documentos por usuário no PostgreSQL do Supabase,
acessados pela API C# (`/api/user-data`). Obras, preços, fornecedores, cotações,
equipes, alojamentos, histórico, rascunhos e preferências não são gravados em
localStorage, IndexedDB ou banco local. O navegador mantém apenas estado transitório
da tela/fila; a sessão do Supabase Auth é a única persistência normal no navegador.
Trocar de conta remonta a aplicação sem reutilizar dados da conta anterior.

O login carrega os documentos remotos antes de liberar as telas internas.
Se faltarem tabelas ou colunas, o acesso interno informa no diálogo de login que
o administrador deve aplicar `supabase/bootstrap_api.sql` no SQL Editor.
A home pública continua explicativa, sem mostrar falhas de importação.
Dados locais não confirmados não são removidos nesse caso.

A fila
mostra pendências e erros, permite tentar novamente e avisa antes de sair com
alterações pendentes. Criação de obra, precificação e saída da conta aguardam
confirmação remota; falha de rede não é apresentada como sucesso.

Dados antigos em `buildtrack_user:<id>:<chave>` são importados somente para o dono
da sessão validada. Divergências são preservadas em documentos de importação
exportáveis, sem sobrescrever a versão remota. Chaves `buildtrack_*` sem dono
verificado ou de outras contas seguem para quarentena administrativa no Supabase,
sem leitura pela conta que as enviou nem atribuição de propriedade. A recuperação
exige verificação pelo administrador. Cada origem local só é removida depois
da confirmação de gravação; se a importação falhar, permanece intacta para repetição.

Fotos e arquivos originais são enviados por `/api/user-files` ao bucket privado
`buildtrack-private` do Supabase Storage, usando o JWT do usuário e a chave pública
do servidor. Documentos guardam referências estáveis, não base64 nem URLs expiradas.
URLs assinadas servem apenas para exibição temporária; arquivos preservados podem
ser abertos pelo indicador de sincronização.

O servidor Vite usa porta 3000 estrita: um segundo processo não migra silenciosamente
para outra porta. Após reiniciar o servidor, recarregue abas antigas para atualizar
o token da conexão HMR; não é necessário fixar o host HMR em `localhost`.

A API exige JWT Supabase com assinatura JWKS, emissor, audiência `authenticated`
e validade verificados. Configure `SUPABASE_URL` e `SUPABASE_JWKS_URL` no ambiente
**do backend**, sem expor `SUPABASE_SECRET_KEY` ao frontend. Somente health e
documentação são públicos. EF filtra todas as entidades por `owner_user_id`,
atribui o dono no servidor e rejeita gravações/referências de outro usuário.
Contratos, snapshots e logs também são persistidos no Supabase e separados
por usuário; não há dicionários estáticos usados como banco.

Para um Supabase vazio ou parcialmente criado, cole **todo**
`supabase/bootstrap_api.sql` no SQL Editor, como administrador. O script gerado
do modelo EF cria as tabelas que a API consulta, completa colunas ausentes,
índices, ownership, RLS, quarentena e bucket privado; pode ser executado novamente.
**Execute a versão atualizada mesmo se já tiver executado a versão anterior**:
documentos, quarentena e Storage são necessários para esta integração.
Não apaga registros nem
atribui donos aos legados. A antiga migração de ownership sozinha pressupõe o
schema base e não inicializa um banco vazio.

A API usa Npgsql/PostgreSQL, não EF InMemory. Não há fallback para PostgreSQL
local: configuração ausente/inválida interrompe a inicialização com erro claro.
Configure a conexão de banco no processo C#; URL/JWKS/publishable/secret key
não substituem a senha do PostgreSQL. Veja os passos, prioridades de configuração
e limites de persistência em `apps/api/README.md`. O código não aplica SQL remoto
automaticamente. Configure também `SUPABASE_PUBLISHABLE_KEY` no backend para Storage;
`SUPABASE_SECRET_KEY` nunca deve ir para o bundle do frontend.

Não há catálogo fictício de fornecedores/imóveis nem seed demonstrativo.
Integrações indisponíveis retornam erros explícitos, não envios, assinaturas,
medições ou análises simuladas. Falhas da API da Claude não geram progresso inventado. A IA roda no backend C#; veja a configuração de credencial em `apps/api/README.md`.
Percentuais de pagamento configuráveis, limiares climáticos e modelos de etapas
são parâmetros de domínio, não observações reais de uma obra.
