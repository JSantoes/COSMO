# Relatório de Desenvolvimento e Auditoria de Testes — CosmoPick

## 1. Introdução e Descrição Resumida do CosmoPick

O **CosmoPick** (*"Explore. Escolha. Guarde."*) é uma aplicação web desenvolvida em **Node.js + Express** com persistência em **PostgreSQL** e interface web em **HTML5, CSS3 e JavaScript**, voltada à exploração e curadoria pessoal de imagens astronômicas fornecidas pelas APIs públicas da NASA.

Suas funcionalidades principais compreendem:
- **Exploração astronômica composta (5 imagens na página inicial):**
  - **2 Destaques do dia:** obtidos aleatoriamente da API oficial *NASA Astronomy Picture of the Day (APOD)* com o parâmetro `count=2` (e contingência automática para o repositório APOD em `science.nasa.gov` diante de indisponibilidade ou limite de requisições `HTTP 429`), filtrando exclusivamente mídias do tipo imagem.
  - **3 Descobertas temáticas:** obtidas da *NASA Image and Video Library* a partir do sorteio de um entre 12 temas astronômicos controlados (como Nebulosas, Galáxias, Buracos negros e Telescópios espaciais), com deduplicação automática em relação aos destaques.
- **Biblioteca pessoal persistida no PostgreSQL:** salvamento de metadados e URLs das imagens (sem armazenamento de arquivos binários no banco), prevenção de duplicidade pelo identificador da NASA (`nasa_id`) ou hash SHA-256 da URL, indicação visual de imagens já salvas, visualização de detalhes e remoção.
- **Gerenciamento de coleções pessoais:** criação, listagem, visualização de detalhes, edição e exclusão de coleções, além de associação N:N entre imagens salvas e múltiplas coleções, garantindo integridade referencial (`ON DELETE CASCADE`).

---

## 2. Ferramentas Utilizadas no Desenvolvimento e nos Testes

| Categoria | Ferramenta / Tecnologia | Versão Configurada / Verificada | Finalidade no Projeto |
|---|---|---|---|
| Runtime | Node.js | `>=22` (verificado em `v24.13.1`) | Execução do servidor backend, API `fetch` nativa e suítes de teste |
| Gerenciador de pacotes | npm | `11.8.0` | Gerenciamento de dependências e execução de scripts |
| Backend Web | Express | `^5.3.0` | Roteamento HTTP REST e entrega dos arquivos estáticos (`public/`) |
| Banco de Dados | PostgreSQL + `pg` | `pg ^8.23.1` | Persistência relacional das tabelas `imagens`, `colecoes` e `colecao_imagens` |
| Configuração | `dotenv` | `^18.0.10` | Carregamento de variáveis de ambiente a partir do arquivo `.env` |
| Frontend | HTML5, CSS3, JS Vanilla | Padrão ES2022+ | Interface responsiva em abas (*Explorar*, *Biblioteca*, *Coleções*) e modais `<dialog>` |
| Testes Unitários e Cobertura | Jest | `^29.7.0` | Execução de testes unitários isolados, mocks (`jest.spyOn`) e relatório de cobertura (`lcov`/texto) |
| Testes de Integração HTTP | Supertest (com Jest) | `^7.3.2` | Requisições HTTP em memória contra a aplicação Express integrada aos serviços e ao PostgreSQL |
| Testes de Sistema (E2E) | Cypress | `^16.5.1` | Configurado em `cypress.config.js` (`baseUrl: http://localhost:3000`) para testes ponta a ponta via navegador |

---

## 3. Descrição dos Níveis de Teste Implementados

A arquitetura de testes do projeto está organizada por nível de abstração em diretórios distintos:

1. **Testes Unitários (`tests/unit/` — Jest):**
   Avaliam unidades isoladas de código (funções puras de sanitização de HTML, validação de mídias da APOD e da NASA Image Library, mapeamento de objetos, sorteio de temas astronômicos, normalização de metadados, geração de identificador determinístico por hash e validação de parâmetros), sem realizar chamadas de rede ou consultas ao PostgreSQL.
2. **Testes de Integração (`tests/integration/` — Jest + Supertest + PostgreSQL):**
   Verificam a comunicação entre as camadas `routes -> controllers -> services -> banco de dados`.
   - Na integração com a NASA (`nasa.test.js`), o `global.fetch` é controlado via `jest.spyOn` para simular cenários determinísticos (retorno válido, descarte de vídeo, deduplicação entre categorias, troca de tema, fallback em `HTTP 429` e erro `HTTP 502`), eliminando dependência da rede ou da aleatoriedade da API externa.
   - Na integração de persistência (`bibliotecaColecoes.test.js`), o Supertest aciona os endpoints Express conectados ao banco **PostgreSQL real**, validando `INSERT`, `SELECT`, `UPDATE`, `DELETE`, restrições `UNIQUE`, `CHECK` e exclusão em cascata (`ON DELETE CASCADE`). Os registros criados nos testes usam prefixos dedicados (`jest-test-` e `[JEST] `) limpos em `beforeEach` e `afterAll`, garantindo independência entre execuções sem afetar dados reais do usuário.
3. **Testes de Sistema / E2E (`cypress/e2e/` — Cypress):**
   O Cypress `16.5.1` encontra-se instalado e configurado em `cypress.config.js`, com os scripts `cy:open` e `cy:run` declarados no `package.json`. Entretanto, na auditoria da estrutura atual verificou-se que o diretório `cypress/e2e/` contém apenas o arquivo `.gitkeep`, não havendo especificações `*.cy.js` implementadas até o momento.

### Atendimento aos Quantitativos Mínimos do Enunciado

| Nível de Teste | Ferramenta Exigida | Ferramenta Utilizada | Mínimo Exigido | Quantidade Implementada | Situação na Auditoria |
|---|---|---|---:|---:|---|
| Testes unitários | Jest | Jest | 5 | **10** (em 2 suítes) | **Atendido** (10 aprovados) |
| Testes de integração | Jest + Supertest | Jest + Supertest (+ PostgreSQL) | 7 | **16** (em 3 suítes) | **Atendido** (16 aprovados) |
| Testes de sistema (E2E) | Cypress | Cypress (configurado) | 4 | **0** (`cypress/e2e/.gitkeep`) | **Pendente** (nenhum arquivo `.cy.js` encontrado) |

---

## 4. Relação dos Casos de Teste Implementados

### 4.1. Testes Unitários (`tests/unit/`)

| ID | Arquivo | Objetivo | Procedimento Realizado | Resultado Esperado | Técnica(s) Aplicada(s) |
|---|---|---|---|---|---|
| **UT-01** | `nasaService.test.js` | Sanitizar HTML e remover rótulos/rodapés de descrições APOD | Invoca `limparDescricao` com string contendo `<strong>Explanation:</strong>`, link `<a>`, entidade `&#39;`, `<br>` e rodapé `Tomorrow's picture` | Retorna apenas `"A dust lane's."` sem tags ou rodapé | Caixa-branca (instruções) |
| **UT-02** | `nasaService.test.js` | Validar itens da APOD aceitando imagens e recusando vídeos/inválidos | Invoca `ehImagemApodValida` com item completo, item sem `hdurl` (mas com `url` HTTPS), `media_type: 'video'`, `null`, sem URLs e com `nasa-logo` | Retorna `true` para as 2 imagens válidas e `false` para os 4 casos inválidos | Particionamento de equivalência; Cobertura de condições e decisões |
| **UT-03** | `nasaService.test.js` | Converter payload da APOD para o modelo padronizado do CosmoPick | Invoca `paraImagemApod(baseApod)` com data, título, explicação HTML, URLs e `copyright` com quebra de linha | Retorna objeto com `nasaId: 'apod-2026-12-07'`, `credito: 'Jane Doe'`, `pagina` APOD formatada e `origem: 'destaque'` | Caixa-branca (instruções e decisões) |
| **UT-04** | `nasaService.test.js` | Validar e converter item da NASA Image and Video Library | Testa `ehItemBibliotecaValido` com item válido, `links: []` e `media_type: 'video'`; em seguida converte item válido com `paraImagemBiblioteca` | Validação retorna `true`, `false`, `false`; conversão seleciona `~orig.jpg` para original, `~medium.jpg` para miniatura e `origem: 'descoberta'` | Particionamento de equivalência; Cobertura de condições e decisões |
| **UT-05** | `nasaService.test.js` | Garantir sorteio restrito à lista de temas astronômicos permitidos | Verifica tamanho de `TEMAS_NASA` e invoca `sortearTema` injetando geradores determinísticos nos extremos `() => 0` e `() => 0.9999` | Lista possui 12 temas; `0` seleciona o primeiro tema (`TEMAS_NASA[0]`) e `0.9999` seleciona o último (`TEMAS_NASA[11]`) | Análise de valor-limite |
| **UT-06** | `bibliotecaColecao.test.js` | Normalizar metadados de imagens vindas da APOD e da NASA Image Library | Invoca `normalizarDadosImagem` com título contendo espaços extras, `origem: 'destaque'` e depois item sem miniatura/data com `origem: 'descoberta'` | Faz `trim` do título, mapeia origens para `'APOD'` e `'NASA Image Library'`, usa `urlOriginal` como fallback de miniatura e `dataReferencia: null` | Particionamento de equivalência; Cobertura de decisões |
| **UT-07** | `bibliotecaColecao.test.js` | Gerar identificador único determinístico pela URL quando `nasaId` está ausente | Invoca `normalizarDadosImagem` duas vezes com títulos diferentes, sem `nasaId`, mas com a mesma `urlOriginal` | Ambos geram o mesmo `nasaId` no formato `url:<32 hex chars>` | Particionamento de equivalência; Cobertura de decisões |
| **UT-08** | `bibliotecaColecao.test.js` | Rejeitar imagens com título vazio, acima do limite ou URL inválida | Invoca `normalizarDadosImagem` com `titulo: '   '`, `titulo` de `256` caracteres (limite 255) e `urlOriginal: 'ftp://invalido'` | Lança `ErroAplicacao` com mensagens específicas para título obrigatório, máximo de 255 caracteres e URL inválida | Particionamento de equivalência; Análise de valor-limite (`256 > 255`) |
| **UT-09** | `bibliotecaColecao.test.js` | Validar nome e descrição na criação/edição de coleção | Invoca `validarDadosColecao` com nome válido e descrição em branco (`'   '`), nome vazio (`''`) e nome com `101` caracteres (limite 100) | Converte descrição vazia em `null`, faz `trim` no nome válido e lança erro para nome vazio ou com `101` caracteres | Particionamento de equivalência; Análise de valor-limite (`101 > 100`) |
| **UT-10** | `bibliotecaColecao.test.js` | Validar identificadores numéricos inteiros positivos de rotas | Invoca `validarIdPositivo` com `'12'`, `'0'`, `'-3'` e `'abc'` | Retorna `12` para entrada válida e lança erro para limite inferior inválido (`0`), negativo (`-3`) e não numérico (`'abc'`) | Particionamento de equivalência; Análise de valor-limite (`0` na fronteira `>= 1`) |

### 4.2. Testes de Integração (`tests/integration/`)

| ID | Arquivo | Objetivo | Procedimento Realizado | Resultado Esperado | Técnica(s) Aplicada(s) |
|---|---|---|---|---|---|
| **IT-01** | `health.test.js` | Verificar disponibilidade da rota de saúde da API | Envia `GET /api/health` via Supertest | Responde `HTTP 200` com `{ status: 'ok' }` | Caixa-branca (instruções) |
| **IT-02** | `nasa.test.js` | Validar composição de 2 destaques APOD (`count=2`) + 3 descobertas temáticas | Mocka `fetch` para APOD (2 imagens) e NASA Image Library (4 imagens) e envia `GET /api/nasa/imagens` | Responde `HTTP 200` com `destaques` (2), `descobertas` (3), `tema` pertencente a `TEMAS_NASA`, `count=2` e `media_type=image` nas URLs consultadas | Particionamento de equivalência; Cobertura de caminhos |
| **IT-03** | `nasa.test.js` | Descartar vídeos da APOD e repetir busca até obter 2 imagens únicas | 1ª chamada APOD retorna 1 imagem + 1 vídeo; 2ª retorna 1 duplicada + 1 nova imagem; 3ª chamada retorna biblioteca | Responde `HTTP 200` com os 2 IDs de imagem válidos (`apod-2026-12-01` e `apod-2026-12-03`), sem vídeos ou duplicatas | Análise de valor-limite (`< 2` vs `2`); Cobertura de caminhos (laço) |
| **IT-04** | `nasa.test.js` | Impedir imagens duplicadas entre Destaques e Descobertas | Mocka APOD com `"Orion Nebula"` e NASA Image Library contendo `"Orion Nebula"` + 3 outras nebulosas | Responde `HTTP 200` com 3 descobertas sem incluir `"Orion Nebula"` | Particionamento de equivalência; Cobertura de decisões |
| **IT-05** | `nasa.test.js` | Alternar para outro tema permitido quando o primeiro retorna menos de 3 imagens | 1º tema consultado na NASA Image Library retorna apenas 1 item; 2º tema retorna 3 itens válidos | Responde `HTTP 200` com 3 descobertas após `3` chamadas `fetch` (1 APOD + 2 temas) | Análise de valor-limite (`1 < 3` vs `3`); Transição de estados / Caminhos |
| **IT-06** | `nasa.test.js` | Acionar fallback APOD sem repetir chamadas quando `api.nasa.gov` responde `HTTP 429` | 1ª chamada APOD responde `{ ok: false, status: 429 }`; 2ª chamada consulta endpoint APOD reserva; 3ª consulta Image Library | Responde `HTTP 200` com 2 destaques e 3 descobertas em exatas `3` chamadas `fetch` (interrupção imediata `break` no 429) | Transição de estados; Cobertura de decisões e caminhos |
| **IT-07** | `nasa.test.js` | Tratar indisponibilidade total das APIs da NASA sem quebrar o servidor | Mocka `fetch` rejeitando com erro de rede e envia `GET /api/nasa/imagens` | Responde `HTTP 502` com mensagem amigável no campo `erro` | Particionamento de equivalência; Cobertura de caminhos (exceção) |
| **IT-08** | `bibliotecaColecoes.test.js` | Persistir imagem no PostgreSQL (apenas metadados e URLs) e consultá-la na biblioteca | Envia `POST /api/imagens`, inspeciona coluna `caminho_local` via SQL no PostgreSQL e consulta `GET /api/imagens` e `GET /api/imagens/:id` | Cria registro (`HTTP 201`), confirma `caminho_local === null` no banco e retorna a imagem na listagem e no detalhe (`HTTP 200`) | Transição de estados (`Não salva -> Salva`); Persistência real |
| **IT-09** | `bibliotecaColecoes.test.js` | Bloquear salvamento duplicado pelo mesmo `nasaId` | Envia `POST /api/imagens` duas vezes com o mesmo `nasaId` e confere `COUNT(*)` na tabela `imagens` | 1ª requisição retorna `201`; 2ª retorna `409 Conflict` apontando a imagem existente; banco mantém `COUNT(*) = 1` | Particionamento de equivalência; Transição de estados (`Salva -> Conflito 409`) |
| **IT-10** | `bibliotecaColecoes.test.js` | Bloquear salvamento duplicado pela URL quando `nasaId` não é informado | Envia `POST /api/imagens` duas vezes sem `nasaId` e com mesma `urlOriginal` | 1ª requisição retorna `201`; 2ª retorna `409 Conflict` | Particionamento de equivalência; Cobertura de decisões |
| **IT-11** | `bibliotecaColecoes.test.js` | Retornar `400` e `404` para payloads inválidos ou imagem inexistente | Envia `POST /api/imagens` com título vazio, `GET /api/imagens/abc`, `GET /api/imagens/99999999` e `DELETE /api/imagens/99999999` | Retorna `400`, `400`, `404` e `404` respectivamente | Particionamento de equivalência |
| **IT-12** | `bibliotecaColecoes.test.js` | Executar ciclo completo CRUD de uma coleção pessoal | Executa `POST /api/colecoes`, `GET /api/colecoes`, `PUT /api/colecoes/:id`, `GET /api/colecoes/:id`, `DELETE /api/colecoes/:id` e novo `GET` | Transita por `201` (criada) -> `200` (listada/editada/detalhada/excluída) -> `404` após exclusão | Transição de estados (`Inexistente -> Criada -> Editada -> Excluída`) |
| **IT-13** | `bibliotecaColecoes.test.js` | Associar uma imagem a múltiplas coleções, impedir vínculo duplicado e desvincular sem apagar da biblioteca | Salva 1 imagem e 2 coleções (A e B); vincula a ambas (`POST`), repete vínculo em A, consulta coleções da imagem, desvincula de A (`DELETE`) e verifica biblioteca | Vínculos inéditos retornam `201`, repetido retorna `409`; imagem lista 2 coleções; após desvincular de A, permanece em B e continua salva em `/api/imagens/:id` (`200`) | Transição de estados; Integridade N:N |
| **IT-14** | `bibliotecaColecoes.test.js` | Garantir integridade referencial (`ON DELETE CASCADE`) ao excluir imagem ou coleção | Vincula `img1` a `col1` e `col2`, e `img2` a `col1`; exclui `img1` e verifica `colecao_imagens`; depois exclui `col1` e verifica `colecao_imagens` e `img2` | Excluir `img1` zera seus vínculos em `colecao_imagens` mantendo `img2` em `col1`; excluir `col1` zera seus vínculos mantendo `img2` viva na biblioteca (`200`) | Transição de estados; Integridade referencial no PostgreSQL |
| **IT-15** | `bibliotecaColecoes.test.js` | Impedir criação de coleções com nomes duplicados (case-insensitive / `trim`) | Cria coleção `[JEST] Duplicada` e tenta criar `  [JEST] duplicada  ` | 1ª retorna `201`; 2ª aciona índice único `uq_colecoes_nome` (`23505`) e retorna `409 Conflict` | Particionamento de equivalência; Cobertura de caminhos (`catch 23505`) |
| **IT-16** | `bibliotecaColecoes.test.js` | Retornar `404` em operações com coleção ou imagem inexistentes | Testa `POST` e `DELETE` de vínculo com `colecaoId` ou `imagemId` `99999999`, além de `PUT` e `DELETE` em coleção `99999999` | Todas as 5 operações respondem `HTTP 404` | Particionamento de equivalência; Cobertura de decisões |

---

## 5. Justificativa da Utilização das Técnicas de Caixa-Preta e Caixa-Branca

### 5.1. Técnicas de Caixa-Preta
As técnicas de caixa-preta foram utilizadas para derivar casos de teste a partir das regras de negócio e contratos da API, independentemente da estrutura interna:

- **Particionamento de Equivalência:** reduziu o domínio de entradas a classes válidas e inválidas representativas. Exemplos verificados:
  - Tipo de mídia da NASA: partição válida (`media_type = 'image'`) vs. partição inválida (`media_type = 'video'`, descartada em `UT-02`, `UT-04` e `IT-03`).
  - Formato de URL e origem: URLs `https://` válidas vs. protocolo não suportado (`ftp://` em `UT-08`) ou logotipo institucional (`nasa-logo` em `UT-02`).
  - Unicidade de recursos: registros inéditos (`HTTP 201`) vs. registros duplicados por `nasaId`, hash de URL ou nome de coleção normalizado (`HTTP 409` em `IT-09`, `IT-10`, `IT-13`, `IT-15`).
  - Identificadores em rotas REST: inteiros positivos existentes (`HTTP 200`), inteiros positivos inexistentes (`HTTP 404` em `IT-11`, `IT-16`) e strings não numéricas (`HTTP 400` em `UT-10`, `IT-11`).
- **Análise de Valor-Limite:** aplicada nas fronteiras numéricas e de cardinalidade onde defeitos de comparação (`<`, `<=`, `>`) são mais frequentes:
  - Comprimento máximo de strings definidas no banco: `titulo` testado em `256` caracteres para o limite `VARCHAR(255)` (`UT-08`) e `nome` de coleção testado em `101` caracteres para o limite `VARCHAR(100)` (`UT-09`), além do limite inferior vazio (`0` caracteres após `trim`). *(Observação da auditoria: os testes exercitam explicitamente o primeiro valor inválido logo acima da fronteira — `256` e `101` — e entradas válidas comuns, embora não testem um literal exato de `255` e `100` caracteres).*
  - Identificadores numéricos positivos (`>= 1`): fronteira inválida `0` e negativo `-3` (`UT-10`).
  - Fronteiras do índice de sorteio em `sortearTema`: `0` (limite inferior exato -> índice `0`) e `0.9999` (limite superior próximo de `1` -> último elemento `TEMAS_NASA[11]`, em `UT-05`).
  - Cardinalidade mínima da composição da página inicial: retorno insuficiente com `1` destaque válido (`< 2` em `IT-03`) e `1` descoberta válida (`< 3` em `IT-05`), forçando nova busca até atingir exatamente `2` e `3`.
- **Transição de Estados:** essencial para validar o ciclo de vida das entidades persistidas e a máquina de contingência da integração externa:
  - **Imagem:** `Não salva` → *(POST)* → `Salva na biblioteca` → *(POST repetido)* → `Rejeitada (409, permanece Salva)` → *(POST vínculo)* → `Associada a Coleção` → *(DELETE vínculo)* → `Desassociada (permanece Salva)` → *(DELETE imagem)* → `Excluída (404 + CASCADE em colecao_imagens)` (`IT-08`, `IT-09`, `IT-13`, `IT-14`).
  - **Coleção:** `Inexistente` → `Criada (0 imagens)` → `Editada` → `Com imagens associadas` → `Excluída (404, mantendo imagens na biblioteca)` (`IT-12`, `IT-14`).
  - **Integração APOD:** `Consulta principal (api.nasa.gov)` → *(HTTP 429)* → `Interrupção imediata de retentativas` → `Fallback (science.nasa.gov)` → `Composição concluída (200)` (`IT-06`).

### 5.2. Técnicas de Caixa-Branca
As técnicas estruturais orientaram a verificação do fluxo interno dos módulos em `src/`:

- **Cobertura de Instruções (92,24% Statements / 93,51% Lines):** garante que quase todas as linhas executáveis de rotas, controladores, serviços e utilitários foram percorridas ao menos uma vez.
- **Cobertura de Decisões / Ramificações (74,04% Branches):** exercita os desvios verdadeiro/falso de estruturas `if`, `try/catch`, operadores ternários e fallbacks `||` (como imagem com e sem `nasaId`, coleção com e sem descrição, resposta HTTP `ok` vs. `!ok`, `erro.code === '23505'`).
- **Cobertura de Condições:** aplicada especialmente nos predicados compostos de filtragem em `src/services/nasaService.js`, como `ehImagemApodValida` (`item && item.media_type === 'image' && item.title && item.date && (ehUrlHttps(item.hdurl) || ehUrlHttps(item.url))`), em que `UT-02` varia individualmente cada subcondição (`item = null`, `media_type = 'video'`, `hdurl = undefined` com `url` válida, ambos ausentes e URL contendo `nasa-logo`).
- **Cobertura de Caminhos:** aplicada nos fluxos com laços e tratamento de exceções de `buscarDestaques` e `buscarDescobertas` (`IT-02` a `IT-07`), cobrindo: (i) caminho direto na 1ª tentativa; (ii) caminho com iteração adicional no `for` por descarte de vídeo; (iii) caminho de saída antecipada (`break`) por `status === 429` seguido de `consultarApodReserva()`; (iv) caminho de avanço para o próximo tema em `temasEmbaralhados` quando `unicas.length < 3`; e (v) caminho de propagação de erro até o controlador (`HTTP 502`).

---

## 6. Resultados Reais da Execução dos Testes

Todos os comandos foram executados separadamente em **Windows 11 Pro (`win32-x64`)** com **Node.js `v24.13.1`** e **PostgreSQL ativo** (banco `cosmo`):

| Execução | Comando Executado | Suítes | Testes Executados | Aprovados | Reprovados | Status |
|---|---|---:|---:|---:|---:|---|
| 1. Testes Unitários | `npm test -- tests/unit` | 2 / 2 | 10 | **10** | 0 | Aprovado |
| 2. Testes de Integração | `npm test -- tests/integration` | 3 / 3 | 16 | **16** | 0 | Aprovado |
| 3. Testes E2E (Cypress) | `npm run cy:run` | 0 | 0 | 0 | 0 | Falha / Sem specs (`cypress/e2e/` vazio) |
| 4. Cobertura Completa (Jest) | `npm run test:coverage` | 5 / 5 | 26 | **26** | 0 | Aprovado (`93,51%` linhas) |

---

## 7. Evidências da Execução (Saídas Reais dos Comandos)

### 7.1. Execução Isolada dos Testes Unitários
Comando: `npx jest tests/unit --runInBand --verbose` (equivalente a `npm test -- tests/unit`)

```text
PASS tests/unit/bibliotecaColecao.test.js
  Validação e normalização da biblioteca e coleções
    √ normaliza metadados de imagem APOD e NASA Image Library (3 ms)
    √ gera identificador determinístico pela URL quando nasaId não é informado
    √ rejeita imagem sem título válido ou sem URL HTTP(S) (10 ms)
    √ valida nome e descrição de coleção (3 ms)
    √ valida identificadores numéricos positivos (2 ms)

PASS tests/unit/nasaService.test.js
  √ limpa rótulo, links, entidades e rodapé da descrição (1 ms)
  √ aceita imagem APOD válida e recusa vídeo ou entradas inválidas
  √ converte item da APOD para o formato do CosmoPick (1 ms)
  √ valida e converte item da NASA Image and Video Library
  √ sorteia apenas temas da lista astronômica permitida (1 ms)

Test Suites: 2 passed, 2 total
Tests:       10 passed, 10 total
Snapshots:   0 total
Time:        0.887 s, estimated 1 s
Ran all test suites matching /tests\\unit/i.
```

### 7.2. Execução Isolada dos Testes de Integração
Comando: `npx jest tests/integration --runInBand --verbose` (equivalente a `npm test -- tests/integration`)

```text
PASS tests/integration/bibliotecaColecoes.test.js
  Biblioteca pessoal (/api/imagens)
    √ salva uma imagem no PostgreSQL apenas com metadados e URLs e consulta na biblioteca (44 ms)
    √ impede o salvamento de imagem duplicada pelo nasaId (HTTP 409) (8 ms)
    √ impede duplicidade pela URL quando nasaId não está disponível (7 ms)
    √ retorna 400 e 404 para entradas inválidas ou imagem inexistente (10 ms)
  Coleções pessoais e relacionamentos (/api/colecoes)
    √ cria, lista, detalha, edita e exclui uma coleção (23 ms)
    √ permite associar uma imagem a múltiplas coleções, impede duplicata na mesma coleção e desvincula sem apagar da biblioteca (70 ms)
    √ mantém integridade referencial (CASCADE) ao excluir imagem ou coleção (31 ms)
    √ impede coleções com nomes duplicados (HTTP 409) (6 ms)
    √ retorna 404 ao associar ou remover com coleção/imagem inexistente (52 ms)

PASS tests/integration/nasa.test.js
  √ retorna 2 destaques APOD (count=2) e 3 descobertas da NASA Image Library (9 ms)
  √ descarta vídeos na APOD e tenta novamente até completar 2 destaques (3 ms)
  √ evita imagens duplicadas entre destaques e descobertas (2 ms)
  √ tenta outro tema permitido quando o primeiro retorna poucas imagens (3 ms)
  √ usa fallback da APOD sem repetir chamadas quando api.nasa.gov responde 429 (3 ms)
  √ responde 502 quando a NASA está inacessível (2 ms)

PASS tests/integration/health.test.js
  √ GET /api/health responde 200 com status ok (10 ms)

Test Suites: 3 passed, 3 total
Tests:       16 passed, 16 total
Snapshots:   0 total
Time:        1.419 s, estimated 2 s
Ran all test suites matching /tests\\integration/i.
```

### 7.3. Execução dos Testes E2E (Cypress)

1. **Primeira tentativa direta no terminal integrado (`npm run cy:run`):** falhou na verificação do binário devido à variável `ELECTRON_RUN_AS_NODE=1` herdada do ambiente Electron da IDE:

```text
> cosmopick@1.0.0 cy:run
> cypress run

It looks like this is your first time using Cypress: 16.5.1

>  Verifying Cypress can run C:\Users\João\AppData\Local\Cypress\Cache\16.5.1\Cypress
×  Verifying Cypress can run C:\Users\João\AppData\Local\Cypress\Cache\16.5.1\Cypress [FAILED: Cypress failed to start.
----------
C:\Users\João\AppData\Local\Cypress\Cache\16.5.1\Cypress\Cypress.exe: bad option: --smoke-test
C:\Users\João\AppData\Local\Cypress\Cache\16.5.1\Cypress\Cypress.exe: bad option: --ping=149
----------
Platform: win32-x64 (Microsoft Windows 11 Pro - 10.0.26300)
Cypress Version: 16.5.1]
```

2. **Segunda execução com `ELECTRON_RUN_AS_NODE` removida e servidor ativo em `http://localhost:3000`:** o Cypress verificou o binário com sucesso e confirmou a ausência de arquivos `*.cy.js`:

```text
√  Verified Cypress!       C:\Users\João\AppData\Local\Cypress\Cache\16.5.1\Cypress

CosmoPick em http://localhost:3000

Can't run because no spec files were found.

We searched for specs matching this glob pattern:

  > C:\Users\João\Documents\COSMO\cypress\e2e\**\*.cy.{js,jsx,ts,tsx}
```

---

## 8. Relatório de Cobertura do Jest e Análise dos Indicadores

Saída real obtida com `npm run test:coverage` (relatório HTML e LCOV gerados em `coverage/`):

```text
> cosmopick@1.0.0 test:coverage
> jest --runInBand --coverage

PASS tests/integration/bibliotecaColecoes.test.js
PASS tests/unit/bibliotecaColecao.test.js
PASS tests/integration/nasa.test.js
PASS tests/integration/health.test.js
PASS tests/unit/nasaService.test.js
--------------------------|---------|----------|---------|---------|---------------------
File                      | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s   
--------------------------|---------|----------|---------|---------|---------------------
All files                 |   92.24 |    74.04 |   93.84 |   93.51 |                     
 src                      |     100 |      100 |     100 |     100 |                     
  app.js                  |     100 |      100 |     100 |     100 |                     
 src/config               |     100 |       50 |     100 |     100 |                     
  database.js             |     100 |       50 |     100 |     100 | 1                   
  temasNasa.js            |     100 |      100 |     100 |     100 |                     
 src/controllers          |   96.29 |      100 |     100 |   96.29 |                     
  bibliotecaController.js |   94.11 |      100 |     100 |   94.11 | 8                   
  colecaoController.js    |   96.55 |      100 |     100 |   96.55 | 8                   
  healthController.js     |     100 |      100 |     100 |     100 |                     
  nasaController.js       |     100 |      100 |     100 |     100 |                     
 src/routes               |     100 |      100 |     100 |     100 |                     
  bibliotecaRoutes.js     |     100 |      100 |     100 |     100 |                     
  colecaoRoutes.js        |     100 |      100 |     100 |     100 |                     
  healthRoutes.js         |     100 |      100 |     100 |     100 |                     
  nasaRoutes.js           |     100 |      100 |     100 |     100 |                     
 src/services             |   90.19 |    73.87 |   91.83 |   91.85 |                     
  bibliotecaService.js    |   90.16 |     82.6 |     100 |   88.46 | 8,32,144-148        
  colecaoService.js       |   92.06 |    85.71 |     100 |    90.9 | 79,97-100,137       
  nasaService.js          |   89.31 |    65.25 |   87.09 |   93.85 | 71-72,77-78,235-240 
 src/utils                |   86.66 |    81.81 |     100 |   85.71 |                     
  erros.js                |   86.66 |    81.81 |     100 |   85.71 | 23-24               
--------------------------|---------|----------|---------|---------|---------------------

Test Suites: 5 passed, 5 total
Tests:       26 passed, 26 total
```

### Análise Crítica dos Indicadores
- **Instruções (`92,24%`), Funções (`93,84%`) e Linhas (`93,51%`):** índices elevados em todas as camadas (`routes` e `app.js` com `100%`, `controllers` com `96,29%` e `services` com `91,85%` de linhas).
- **Ramificações / Decisões (`74,04%`):** percentual inferior ao de linhas porque o código contém ramificações defensivas e tratadores de condições de corrida ou erro inesperado `HTTP 500`, especificamente:
  - `bibliotecaService.js` (linhas `144-148`): bloco `catch (erro.code === '23505')` que atua como segunda barreira de concorrência caso duas requisições simultâneas passem pela verificação prévia `buscarPorNasaId`.
  - `colecaoService.js` (linhas `97-100`, `79`, `137`): captura de erro `23505` durante `UPDATE` e relançamento de erros inesperados de banco.
  - `nasaService.js` (linhas `71-72`, `77-78`, `235-240`): seletores secundários de tamanho de imagem (`~large.` / `~small.`) e erro final caso todos os 12 temas falhem consecutivamente.
  - `erros.js` (linhas `23-24`) e `controllers` (linha `8`): tratamento genérico `HTTP 500` para falhas internas não previstas (ex.: queda abrupta do PostgreSQL).

---

## 9. Falhas e Pendências Identificadas na Auditoria

Diferenciando claramente a natureza de cada achado:

1. **Pendência de Requisito Acadêmico (Testes E2E no Cypress):**
   - **Diagnóstico:** o enunciado exige no mínimo **4 testes de sistema (E2E) no Cypress**, porém `cypress/e2e/` ainda não possui arquivos `.cy.js` (apenas `.gitkeep`). Nenhuma alteração não solicitada foi feita nos testes para preservar a estrutura atual até validação deste diagnóstico.
2. **Problema de Ambiente na Execução do Cypress (`ELECTRON_RUN_AS_NODE=1`):**
   - **Diagnóstico:** não é defeito da aplicação nem do Cypress, mas uma interferência de terminais integrados em editores baseados em Electron (VS Code / Antigravity), que exportam `ELECTRON_RUN_AS_NODE=1` e fazem `Cypress.exe` iniciar em modo Node puro, rejeitando `--smoke-test`.
   - **Solução verificada:** executar em terminal externo do Windows ou limpar a variável na sessão PowerShell (`Remove-Item Env:ELECTRON_RUN_AS_NODE -ErrorAction SilentlyContinue`) antes de `npm run cy:run` / `npm run cy:open`, mantendo o servidor ativo em `http://localhost:3000`.
3. **Organização dos Scripts no `package.json`:**
   - **Diagnóstico:** `npm test` roda `jest --runInBand` (executando unitários e integração juntos se nenhum filtro for passado). A execução separada funciona nativamente passando o diretório (`npm test -- tests/unit` e `npm test -- tests/integration`), podendo opcionalmente receber apelidos dedicados `test:unit` e `test:integration` no `package.json`.

---

## 10. Dificuldades Encontradas e Considerações Finais

Durante o desenvolvimento e a validação dos testes do CosmoPick, destacaram-se quatro desafios técnicos reais:

1. **Limites de Requisição (`HTTP 429`) e Instabilidade (`HTTP 503`) da API Oficial da NASA:** o uso de `DEMO_KEY` em `api.nasa.gov/planetary/apod` atinge rapidamente o limite de 30 requisições/hora. A aplicação foi ajustada para interromper retentativas ao receber `429`/`403` e acionar fallback oficial em `science.nasa.gov`, enquanto os testes automatizados isolaram `global.fetch` com dados controlados para garantir determinismo.
2. **Restrições Reais do Esquema PostgreSQL:** a execução dos testes de integração contra o banco real revelou índices únicos específicos (`uq_imagens_destaque` parcial para `WHERE destaque` e `uq_colecoes_nome` funcional em `lower(btrim(nome))`), permitindo alinhar a camada de serviço para retornar `HTTP 409 Conflict` em vez de erros internos `500`.
3. **Isolamento de Dados nos Testes com Banco Real:** para testar `FOREIGN KEY ... ON DELETE CASCADE` e `UNIQUE` no PostgreSQL sem destruir dados reais salvos pelo usuário na aplicação, adotou-se limpeza seletiva por prefixos exclusivos de teste (`jest-test-` e `[JEST] `) e encerramento explícito do `pool` em `afterAll`.
4. **Execução do Cypress em Ambiente Windows + IDE Electron:** diagnosticada e contornada a colisão da variável `ELECTRON_RUN_AS_NODE=1` durante a verificação inicial do binário do Cypress `16.5.1`.

**Conclusão:** as camadas de **testes unitários (10/10 — mínimo 5)** e **testes de integração (16/16 — mínimo 7)** atendem integralmente às ferramentas, técnicas de caixa-preta/caixa-branca, determinismo e cobertura (`93,51%` das linhas em `src/`). Para atingir 100% da tabela quantitativa do enunciado, resta apenas implementar os **4 cenários E2E em `cypress/e2e/`** utilizando `cy.intercept` para controlar o retorno da NASA na interface.
