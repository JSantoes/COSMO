# CosmoPick

> **Explore. Escolha. Guarde.**

O **CosmoPick** é uma aplicação web para exploração, seleção e organização pessoal de imagens astronômicas obtidas das APIs oficiais da NASA, com persistência de biblioteca pessoal e coleções temáticas em banco de dados **PostgreSQL**.

---

## Principais Funcionalidades

- **Exploração astronômica na página inicial (5 imagens sem duplicatas):**
  - **Destaques do dia (2 imagens):** obtidas aleatoriamente da *NASA Astronomy Picture of the Day (APOD)* (`count=2`), filtrando vídeos e entradas inválidas (com contingência automática para o acervo APOD da NASA em caso de limite `HTTP 429` ou indisponibilidade temporária).
  - **Descobertas (3 imagens):** obtidas da *NASA Image and Video Library* a partir do sorteio de um entre 12 temas astronômicos curados (*Terra, Lua, Sol, Sistema Solar, Planetas, Galáxias, Nebulosas, Estrelas, Buracos negros, Astronautas, Exploração espacial* e *Telescópios espaciais*).
- **Visualização de detalhes:** modal com imagem em alta resolução, título, data de publicação, origem, créditos e descrição completa.
- **Biblioteca pessoal (`/api/imagens` — CRUD completo):**
  - Salvamento dos metadados e URLs das imagens no PostgreSQL (sem gravar binários no banco).
  - Prevenção de duplicidade pelo identificador da NASA (`nasa_id`) ou hash SHA-256 da URL.
  - Indicação visual (`✓ Salva na biblioteca`) nos cards e no modal de detalhes.
  - Consulta de todas as imagens salvas, edição de metadados (título, descrição, data de publicação, crédito e URL preservando o `nasa_id` e vínculos com coleções), estado vazio informativo e exclusão da biblioteca.
- **Coleções pessoais (`/api/colecoes`):**
  - Criação, listagem, visualização de detalhes, edição de nome/descrição e exclusão de coleções.
  - Associação de uma imagem salva a uma ou mais coleções e remoção da imagem de uma coleção sem excluí-la da biblioteca.
  - Integridade referencial garantida no banco (`ON DELETE CASCADE`).

---

## Tecnologias Utilizadas

- **Backend:** Node.js (`>=22`), Express `^5.3.0`, `pg` `^8.23.1`, `dotenv` `^18.0.10`
- **Banco de Dados:** PostgreSQL
- **Frontend:** HTML5, CSS3 e JavaScript Vanilla (servido estaticamente pelo Express em `public/`)
- **Testes Automatizados e Cobertura:**
  - **Unitários e Cobertura:** Jest `^29.7.0`
  - **Integração (API + Serviços + PostgreSQL):** Jest `^29.7.0` + Supertest `^7.3.2`
  - **Sistema (E2E):** Cypress `^16.5.1`

---

## Pré-requisitos

- **Node.js 22 ou superior** (`node -v`) e **npm** (`npm -v`)
- **PostgreSQL** em execução localmente (porta padrão `5432`)
- Chave de API da NASA (opcional — pode ser gerada gratuitamente em https://api.nasa.gov; sem ela, o sistema utiliza `DEMO_KEY` com fallback automático)

---

## Como Configurar o Ambiente

### 1. Instalar as dependências do projeto

Na raiz do projeto, execute:

```bash
npm install
```

### 2. Configurar o banco de dados PostgreSQL

Crie o banco de dados no PostgreSQL (por exemplo, `cosmo`):

```sql
CREATE DATABASE cosmo;
```

### 3. Executar o script de criação/ajuste das tabelas

Aplique o script idempotente `database/schema.sql` no banco criado para garantir as tabelas `imagens`, `colecoes` e `colecao_imagens`, além das chaves estrangeiras e índices de unicidade:

**Via `psql`:**
```bash
psql -U postgres -d cosmo -f database/schema.sql
```

**Ou via Node.js (após configurar o `.env` no passo seguinte):**
```bash
node -e "require('dotenv').config(); const fs = require('fs'); const pool = require('./src/config/database'); pool.query(fs.readFileSync('database/schema.sql', 'utf8')).then(() => { console.log('Schema aplicado com sucesso.'); return pool.end(); });"
```

### 4. Configurar as variáveis de ambiente (`.env`)

Copie o arquivo `.env.example` para `.env`:

- **Windows (CMD / PowerShell):**
  ```powershell
  Copy-Item .env.example .env
  ```
- **Linux / macOS:**
  ```bash
  cp .env.example .env
  ```

Edite o arquivo `.env` ajustando usuário, senha, nome do banco PostgreSQL e sua `NASA_API_KEY`:

```env
PORT=3000
DATABASE_URL=postgresql://postgres:SUA_SENHA@localhost:5432/cosmo
NASA_APOD_URL=https://api.nasa.gov/planetary/apod
NASA_IMAGES_URL=https://images-api.nasa.gov/search
NASA_API_KEY=DEMO_KEY
```

---

## Como Iniciar o Backend e o Frontend

O servidor Express inicia a API REST e serve automaticamente o frontend (`public/`) na mesma porta configurada em `PORT` (padrão `3000`):

- **Modo padrão:**
  ```bash
  npm start
  ```
- **Modo de desenvolvimento (reinício automático com `--watch`):**
  ```bash
  npm run dev
  ```

Acesse no navegador: **http://localhost:3000**

### Principais Endpoints da API
- `GET /api/health` — status de saúde da aplicação.
- `GET /api/nasa/imagens` — retorna `{ tema, destaques, descobertas }` (2 destaques APOD + 3 descobertas temáticas).
- `GET /api/imagens` | `GET /api/imagens/:id` | `POST /api/imagens` | `PUT /api/imagens/:id` | `DELETE /api/imagens/:id` — CRUD completo da biblioteca pessoal.
- `GET /api/colecoes` | `GET /api/colecoes/:id` | `POST /api/colecoes` | `PUT /api/colecoes/:id` | `DELETE /api/colecoes/:id` — CRUD completo de coleções pessoais.
- `POST /api/colecoes/:id/imagens` | `DELETE /api/colecoes/:id/imagens/:imagemId` — associação e remoção de imagens em coleções.

---

## Como Executar os Testes Automatizados

> **Importante:** os testes de integração utilizam o PostgreSQL configurado em `DATABASE_URL` no `.env` (isolando seus registros com os prefixos `jest-test-` e `[JEST] `, sem apagar dados reais salvos na aplicação).

### 1. Executar apenas os Testes Unitários (Jest)
```bash
npm run test:unit
```

### 2. Executar apenas os Testes de Integração (Jest + Supertest + PostgreSQL)
```bash
npm run test:integration
```

### 3. Executar todos os testes Jest (Unitários + Integração)
```bash
npm test
```

### 4. Executar os Testes de Sistema / E2E (Cypress)

Os testes E2E (`cypress/e2e/cosmopick.cy.js`) utilizam `cy.intercept` para controlar os dados da NASA e interagem com o backend e o PostgreSQL reais (isolando registros com o prefixo `[CYPRESS]`). Eles exigem que a aplicação esteja rodando em `http://localhost:3000`:

1. Em um terminal, inicie o servidor:
   ```bash
   npm start
   ```
2. Em outro terminal, execute o Cypress em modo headless ou interativo:
   ```bash
   npm run cy:run
   ```
   ou:
   ```bash
   npm run cy:open
   ```

---

## Como Gerar o Relatório de Cobertura de Código

Para executar as suítes do Jest e gerar o relatório completo de cobertura de código sobre `src/`:

```bash
npm run test:coverage
```

Os artefatos gerados ficam disponíveis em:
- **Resumo no terminal:** tabela com percentuais de `% Stmts`, `% Branch`, `% Funcs` e `% Lines`.
- **Relatório LCOV:** `coverage/lcov.info`
- **Relatório HTML navegável:** `coverage/lcov-report/index.html`

Para a documentação detalhada da estratégia, casos de teste, evidências reais de execução e análise de cobertura, consulte **[RELATORIO_TESTES.md](RELATORIO_TESTES.md)**.

---

## Estrutura do Projeto

```text
COSMO/
├── cypress/
│   └── e2e/                  # Especificações de testes E2E (Cypress)
├── database/
│   └── schema.sql            # Script SQL idempotente das tabelas e índices PostgreSQL
├── public/
│   ├── css/style.css         # Estilos da interface (tema escuro responsivo)
│   ├── js/app.js             # Lógica de frontend e integração com a API REST
│   └── index.html            # Página principal (abas Explorar, Biblioteca e Coleções)
├── src/
│   ├── config/               # Conexão PostgreSQL (database.js) e temas da NASA (temasNasa.js)
│   ├── controllers/          # Controladores HTTP Express
│   ├── routes/               # Definição das rotas REST (/api/health, /api/nasa, /api/imagens, /api/colecoes)
│   ├── services/             # Regras de negócio, integração NASA e persistência PostgreSQL
│   ├── utils/                # Tratamento padronizado de erros e validações (erros.js)
│   ├── app.js                # Configuração da aplicação Express
│   └── server.js             # Ponto de entrada do servidor HTTP
├── tests/
│   ├── integration/          # Testes de integração (Jest + Supertest + PostgreSQL)
│   └── unit/                 # Testes unitários (Jest)
├── .env.example              # Modelo de variáveis de ambiente
├── cypress.config.js         # Configuração do Cypress (baseUrl: http://localhost:3000)
├── package.json              # Dependências, scripts e configuração do Jest
├── README.md                 # Guia de instalação, execução e uso do projeto
└── RELATORIO_TESTES.md       # Relatório técnico completo dos testes e cobertura
```
