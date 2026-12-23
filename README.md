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

## Isolamento por usuário

Todos os caches internos usam chaves `buildtrack_user:<id>:<chave>` após validação
da sessão. Trocar de conta remonta a aplicação e não reaproveita estado em memória.
Obras, preços, fornecedores, cotações, equipes, fotos e alojamentos ficam separados.
Chaves antigas sem dono continuam no navegador, mas não são lidas nem migradas
automaticamente: ninguém recebe dados legados só por entrar primeiro.

A API exige JWT Supabase com assinatura JWKS, emissor, audiência `authenticated`
e validade verificados. Configure `SUPABASE_URL` e `SUPABASE_JWKS_URL` no ambiente
**do backend**, sem expor `SUPABASE_SECRET_KEY` ao frontend. Somente health e
documentação são públicos. EF filtra todas as entidades por `owner_user_id`,
atribui o dono no servidor e rejeita gravações/referências de outro usuário.
Contratos, snapshots e logs em memória também são separados por usuário;
esses dados em memória não sobrevivem a reinícios do backend.

Para um Supabase vazio ou parcialmente criado, cole **todo**
`supabase/bootstrap_api.sql` no SQL Editor, como administrador. O script gerado
do modelo EF cria as 16 tabelas que a API consulta, completa colunas ausentes,
índices, ownership e RLS; pode ser executado novamente. Não apaga registros nem
atribui donos aos legados. A antiga migração de ownership sozinha pressupõe o
schema base e não inicializa um banco vazio.

A API usa Npgsql/PostgreSQL, não EF InMemory. Sem configuração de banco, aponta
para o Supabase **local** em `localhost:54322`, não para o projeto remoto.
Configure a conexão de banco no processo C#; URL/JWKS/publishable/secret key
não substituem a senha do PostgreSQL. Veja os passos, prioridades de configuração
e limites de persistência em `apps/api/README.md`. O código não aplica SQL remoto
automaticamente.

Não há catálogo fictício de fornecedores/imóveis nem seed demonstrativo.
Integrações indisponíveis retornam erros explícitos, não envios, assinaturas,
medições ou análises simuladas. Falhas do Ollama não geram progresso inventado.
Percentuais de pagamento configuráveis, limiares climáticos e modelos de etapas
são parâmetros de domínio, não observações reais de uma obra.
