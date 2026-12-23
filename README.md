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
A localização da obra é usada para consultar o clima; se faltar ou for ambígua,
informe/selecione a cidade na própria linha. A previsão atualiza diariamente e a
cada hora, com impactos orientativos disponíveis em “Impacto na obra”.
Consulte os limites e a licença do Open-Meteo em `apps/api/README.md`.

A proteção de navegação do frontend não substitui autorização no servidor.
Atualmente os controllers da API C# não exigem autenticação e aceitam chamadas
sem token; é necessário configurar autorização de endpoints antes de exposição
pública de dados internos.
