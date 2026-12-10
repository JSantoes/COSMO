# CosmoPick

Explore. Escolha. Guarde.

## Requisitos
Node.js 22+ e PostgreSQL.

## Como executar
1. `npm install`
2. Copie `.env.example` para `.env` e ajuste a conexão com o PostgreSQL e `NASA_API_KEY`.
3. Caso o banco ainda não tenha as tabelas/colunas, aplique `database/schema.sql`.
4. `npm start` e abra http://localhost:3000
5. `npm test` (ou `npm run test:coverage`)

## Rotas principais da API
- `GET /api/health` — verificação de saúde do servidor.
- `GET /api/nasa/imagens` — 2 destaques via APOD (`count=2`) + 3 descobertas via NASA Image and Video Library.
- `GET / POST /api/imagens` e `GET / DELETE /api/imagens/:id` — gerenciamento da biblioteca pessoal.
- `GET / POST /api/colecoes` e `GET / PUT / DELETE /api/colecoes/:id` — gerenciamento de coleções.
- `POST /api/colecoes/:id/imagens` e `DELETE /api/colecoes/:id/imagens/:imagemId` — associação de imagens às coleções.
