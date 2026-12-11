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
| Testes Unitários e Cobertura | Jest | `^29.7.0` | Execução de testes unitários isolados, mocks (`jest.spyOn`) e relatório de cobertura (`lcov`/HTML/texto) |
| Testes de Integração HTTP | Supertest (com Jest) | `^7.3.2` | Requisições HTTP contra a aplicação Express integrada aos serviços e ao PostgreSQL |
| Testes de Sistema (E2E) | Cypress | `^16.5.1` | Automação de navegador ponta a ponta em `http://localhost:3000` com interceptação controlada da API externa |

---

## 3. Descrição dos Níveis de Teste Implementados

A arquitetura de testes do projeto está organizada por nível de abstração em diretórios independentes e executáveis separadamente:

1. **Testes Unitários (`tests/unit/` — Jest — `npm run test:unit`):**
   Avaliam unidades isoladas de código (funções puras de sanitização de HTML, validação de mídias da APOD e da NASA Image Library, mapeamento de objetos, sorteio de temas astronômicos, normalização de metadados, geração de identificador determinístico por hash e validação de parâmetros), sem realizar chamadas de rede ou consultas ao PostgreSQL.
2. **Testes de Integração (`tests/integration/` — Jest + Supertest + PostgreSQL — `npm run test:integration`):**
   Verificam a comunicação entre as camadas `routes -> controllers -> services -> banco de dados`.
   - Na integração com a NASA (`nasa.test.js`), o `global.fetch` é controlado via `jest.spyOn` para simular cenários determinísticos (retorno válido, descarte de vídeo, deduplicação entre categorias, troca de tema, fallback em `HTTP 429` e erro `HTTP 502`), eliminando dependência da rede ou da aleatoriedade da API externa.
   - Na integração de persistência (`bibliotecaColecoes.test.js`), o Supertest aciona os endpoints Express conectados ao banco **PostgreSQL real**, validando `INSERT`, `SELECT`, `UPDATE`, `DELETE`, restrições `UNIQUE`, `CHECK` e exclusão em cascata (`ON DELETE CASCADE`). Os registros de teste utilizam prefixos exclusivos (`jest-test-` e `[JEST] `) limpos em `beforeEach` e `afterAll`, garantindo independência sem afetar dados reais do usuário.
3. **Testes de Sistema / E2E (`cypress/e2e/` — Cypress — `npm run cy:run`):**
   Simulam fluxos reais do usuário no navegador interagindo com o DOM (`public/index.html`, abas, botões, formulários e modais `<dialog>`). Para evitar não-determinismo ou indisponibilidade externa da NASA, a rota `GET /api/nasa/imagens` é controlada com `cy.intercept`, enquanto todas as operações de biblioteca e coleções (`/api/imagens` e `/api/colecoes`) trafegam de ponta a ponta pelo servidor Express e pelo PostgreSQL real (isoladas pelo prefixo `[CYPRESS]` / `cypress-e2e-`).

### Atendimento aos Quantitativos Mínimos do Enunciado

| Nível de Teste | Ferramenta Exigida | Ferramenta Utilizada | Mínimo Exigido | Quantidade Implementada | Situação |
|---|---|---|---:|---:|---|
| Testes unitários | Jest | Jest | 5 | **10** (em 2 suítes) | **Atendido** (10/10 aprovados) |
| Testes de integração | Jest + Supertest | Jest + Supertest (+ PostgreSQL) | 7 | **16** (em 3 suítes) | **Atendido** (16/16 aprovados) |
| Testes de sistema (E2E) | Cypress | Cypress | 4 | **5** (em 1 suíte) | **Atendido** (5/5 aprovados) |
| **Total Geral** | — | — | **16** | **31** | **100% Aprovados (31/31)** |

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

### 4.3. Testes de Sistema / E2E (`cypress/e2e/cosmopick.cy.js`)

| ID | Arquivo | Objetivo | Procedimento Realizado | Resultado Esperado | Técnica(s) Aplicada(s) |
|---|---|---|---|---|---|
| **E2E-01** | `cosmopick.cy.js` | Validar renderização inicial (2 Destaques do dia + 3 Descobertas) e abertura/fechamento do modal de detalhes | Intercepta `/api/nasa/imagens` com payload controlado, acessa `/`, confere contagens nas seções, clica em `Ver detalhes` em um destaque e depois em `Fechar` | Exibe exatamente 2 cards em `#destaques`, 3 cards em `#descobertas` com badge `Tema: Nebulosas`, abre `dialog#detalhes` com título/crédito/descrição e fecha o modal | Análise de valor-limite (cardinalidade `2 + 3`); Transição de estados (modal fechado/aberto/fechado) |
| **E2E-02** | `cosmopick.cy.js` | Salvar imagem pela interface, verificar selo visual de salva e consultar na aba Biblioteca | Clica em `Salvar na biblioteca` em `Nebulosa de Órion`, valida notificação e selo no card e navega até a aba `Biblioteca` | Exibe notificação de sucesso, selo `Salva na biblioteca` e botão `Remover da biblioteca` no card, além de listar a imagem em `#lista-biblioteca` | Transição de estados (`Não salva -> Salva na UI e PostgreSQL`) |
| **E2E-03** | `cosmopick.cy.js` | Criar e editar nome e descrição de uma coleção pessoal via interface | Abre aba `Coleções`, clica em `Nova coleção`, preenche e submete formulário; em seguida clica em `Editar` no card criado, altera nome e descrição e salva | Coleção aparece com `0 imagens` e, após edição, atualiza título e descrição na listagem | Transição de estados (`Criada -> Editada`) |
| **E2E-04** | `cosmopick.cy.js` | Associar imagem salva a uma coleção e removê-la da coleção sem excluí-la da biblioteca | Salva `Pilares da Criação`, cria coleção `Galeria JWST`, vincula pela aba `Biblioteca` (`Adicionar à coleção`), abre `Ver detalhes` da coleção, clica em `Remover da coleção` e retorna à `Biblioteca` | Coleção passa a exibir `1 imagem`, lista a imagem em seus detalhes, exibe estado vazio após desvincular e mantém a imagem intacta na `Biblioteca` | Transição de estados (vínculo e desvínculo preservando entidade principal) |
| **E2E-05** | `cosmopick.cy.js` | Excluir imagem da biblioteca e tratar erro `HTTP 502` da NASA sem quebrar a página | Salva `Galáxia de Andrômeda`, exclui pela aba `Biblioteca`, retorna para `Explorar`, intercepta `/api/nasa/imagens` com `502`, clica em `Atualizar imagens` e verifica a página | Card some da `Biblioteca`, volta ao estado `Salvar na biblioteca` em `Explorar` e exibe mensagem amigável em `#status` mantendo o cabeçalho e a aplicação operantes | Transição de estados; Particionamento de equivalência (falha da API externa) |

---

## 5. Justificativa da Utilização das Técnicas de Caixa-Preta e Caixa-Branca

### 5.1. Técnicas de Caixa-Preta
As técnicas de caixa-preta foram utilizadas para derivar casos de teste a partir das regras de negócio, contratos da API e fluxos da interface:

- **Particionamento de Equivalência:** reduziu o domínio de entradas a classes válidas e inválidas representativas:
  - Tipo de mídia da NASA: partição válida (`media_type = 'image'`) vs. partição inválida (`media_type = 'video'`, descartada em `UT-02`, `UT-04` e `IT-03`).
  - Formato de URL e origem: URLs `https://` válidas vs. protocolo não suportado (`ftp://` em `UT-08`) ou logotipo institucional (`nasa-logo` em `UT-02`).
  - Unicidade de recursos: registros inéditos (`HTTP 201`) vs. registros duplicados por `nasaId`, hash de URL ou nome de coleção normalizado (`HTTP 409` em `IT-09`, `IT-10`, `IT-13`, `IT-15`).
  - Identificadores em rotas REST e respostas externas: inteiros positivos existentes (`HTTP 200`), inteiros inexistentes (`HTTP 404` em `IT-11`, `IT-16`), strings inválidas (`HTTP 400` em `UT-10`, `IT-11`) e falha externa da NASA (`HTTP 502` em `IT-07` e `E2E-05`).
- **Análise de Valor-Limite:** aplicada nas fronteiras numéricas e de cardinalidade:
  - Comprimento máximo das colunas no PostgreSQL: `titulo` testado em `256` caracteres para o limite `VARCHAR(255)` (`UT-08`) e `nome` de coleção testado em `101` caracteres para o limite `VARCHAR(100)` (`UT-09`), além do limite inferior vazio (`0` caracteres após `trim`).
  - Identificadores inteiros positivos (`>= 1`): fronteira inválida `0` e negativo `-3` (`UT-10`).
  - Fronteiras do índice de sorteio em `sortearTema`: `0` (primeiro índice `0`) e `0.9999` (último índice `11`, em `UT-05`).
  - Cardinalidade obrigatória da página inicial: retorno insuficiente com `1` destaque (`< 2` em `IT-03`) e `1` descoberta (`< 3` em `IT-05`) vs. composição exata `2 + 3 = 5` (`IT-02` e `E2E-01`).
- **Transição de Estados:** validou de ponta a ponta o ciclo de vida das entidades e da interface:
  - **Imagem:** `Não salva` → `Salva na biblioteca (selo visual)` → `Rejeitada se duplicada (409)` → `Associada a Coleção` → `Desvinculada da Coleção (permanece Salva)` → `Excluída da Biblioteca (CASCADE + retorno do botão ao estado inicial)` (`IT-08`, `IT-09`, `IT-13`, `IT-14`, `E2E-02`, `E2E-04`, `E2E-05`).
  - **Coleção:** `Inexistente` → `Criada (0 imagens)` → `Editada` → `Com imagens` → `Vazia após remoção de vínculo` → `Excluída (404)` (`IT-12`, `E2E-03`, `E2E-04`).
  - **Contingência APOD:** `Consulta principal (api.nasa.gov)` → `HTTP 429` → `Interrupção de retentativas` → `Fallback APOD reserva (200)` (`IT-06`).

### 5.2. Técnicas de Caixa-Branca
As técnicas estruturais orientaram a verificação do fluxo interno dos módulos em `src/`:

- **Cobertura de Instruções (`92,24%` Statements) e Linhas (`93,51%` Lines):** comprova a execução da quase totalidade das instruções de rotas, controladores, serviços e utilitários.
- **Cobertura de Decisões / Ramificações (`74,04%` Branches):** exercita os desvios verdadeiro/falso de estruturas `if`, `try/catch`, operadores ternários e fallbacks `||`.
- **Cobertura de Condições:** aplicada nos predicados booleanos compostos em `src/services/nasaService.js`, como `ehImagemApodValida` (`item && item.media_type === 'image' && item.title && item.date && (ehUrlHttps(item.hdurl) || ehUrlHttps(item.url))`), variando cada subcondição individualmente em `UT-02` e `UT-04`.
- **Cobertura de Caminhos:** aplicada nos laços e desvios de exceção em `buscarDestaques` e `buscarDescobertas` (`IT-02` a `IT-07`), cobrindo caminho direto, repetição por descarte de vídeo, saída antecipada `break` em `HTTP 429` + fallback reserva, troca de tema por insuficiência de imagens e falha total `HTTP 502`.

---

## 6. Resultados Reais da Execução dos Testes

Todos os quatro comandos foram executados separadamente em **Windows 11 Pro (`win32-x64`)**, com **Node.js `v24.13.1`** e **PostgreSQL ativo** (banco `cosmo`):

| Execução | Comando Executado | Suítes | Testes Executados | Aprovados | Reprovados | Status |
|---|---|---:|---:|---:|---:|---|
| 1. Testes Unitários | `npm run test:unit` | 2 / 2 | 10 | **10** | 0 | Aprovado |
| 2. Testes de Integração | `npm run test:integration` | 3 / 3 | 16 | **16** | 0 | Aprovado |
| 3. Testes E2E (Cypress) | `npm run cy:run` | 1 / 1 | 5 | **5** | 0 | Aprovado |
| 4. Cobertura de Código (Jest) | `npm run test:coverage` | 5 / 5 | 26 | **26** | 0 | Aprovado (`93,51%` linhas) |

---

## 7. Evidências da Execução (Saídas Reais dos Comandos)

### 7.1. Testes Unitários (`npm run test:unit`)

```text
> cosmopick@1.0.0 test:unit
> jest tests/unit --runInBand

PASS tests/unit/bibliotecaColecao.test.js
PASS tests/unit/nasaService.test.js

Test Suites: 2 passed, 2 total
Tests:       10 passed, 10 total
Snapshots:   0 total
Time:        1.648 s
Ran all test suites matching /tests\\unit/i.
```

### 7.2. Testes de Integração (`npm run test:integration`)

```text
> cosmopick@1.0.0 test:integration
> jest tests/integration --runInBand

PASS tests/integration/bibliotecaColecoes.test.js
PASS tests/integration/nasa.test.js
PASS tests/integration/health.test.js

Test Suites: 3 passed, 3 total
Tests:       16 passed, 16 total
Snapshots:   0 total
Time:        2.001 s
Ran all test suites matching /tests\\integration/i.
```

### 7.3. Testes de Sistema / E2E (`npm run cy:run`)

```text
  Running:  cosmopick.cy.js                                                                 (1 of 1)


  CosmoPick — Testes de Sistema (E2E)
    √ E2E-01: exibe 2 destaques do dia e 3 descobertas temáticas e abre o modal de detalhes (904ms)
    √ E2E-02: salva imagem na biblioteca, exibe indicação visual de salva e lista na aba Biblioteca (548ms)
    √ E2E-03: cria e edita uma coleção pessoal pela interface (1165ms)
    √ E2E-04: associa imagem salva a uma coleção e remove da coleção sem excluí-la da biblioteca (1523ms)
    √ E2E-05: remove imagem da biblioteca e trata erro de consulta à NASA sem quebrar a página (559ms)


  5 passing (5s)


       Spec                                              Tests  Passing  Failing  Pending  Skipped  
  ┌────────────────────────────────────────────────────────────────────────────────────────────────┐
  │ √  cosmopick.cy.js                          00:04        5        5        -        -        - │
  └────────────────────────────────────────────────────────────────────────────────────────────────┘
    √  All specs passed!                        00:04        5        5        -        -        -
```

---

## 8. Relatório de Cobertura do Jest e Análise dos Indicadores

Saída real obtida com `npm run test:coverage` (relatórios gerados em `coverage/lcov.info` e `coverage/lcov-report/index.html`):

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
- **Instruções (`92,24%`), Funções (`93,84%`) e Linhas (`93,51%`):** cobertura alta e equilibrada em todas as camadas (`app.js` e `routes` com `100%`, `controllers` com `96,29%` e `services` com `91,85%`).
- **Ramificações / Decisões (`74,04%`):** as ramificações não percorridas correspondem majoritariamente a proteções defensivas de concorrência e erros internos inesperados (`HTTP 500`), como:
  - `bibliotecaService.js` (linhas `144-148`): bloco `catch (erro.code === '23505')` que protege contra condição de corrida entre duas requisições simultâneas após `buscarPorNasaId`.
  - `colecaoService.js` (linhas `97-100`, `79`, `137`): captura de colisão de nome `23505` em `UPDATE` e relançamento de falhas inesperadas do driver `pg`.
  - `nasaService.js` (linhas `71-72`, `77-78`, `235-240`): seletores alternativos de imagem (`~large.` / `~small.`) e exceção final caso todos os 12 temas falhem simultaneamente.
  - `erros.js` (linhas `23-24`): resposta genérica `HTTP 500` para exceções não mapeadas.

---

## 9. Falhas Identificadas e Corrigidas Durante a Auditoria

1. **Interferência da variável `ELECTRON_RUN_AS_NODE=1` no Cypress (Problema de Ambiente — Corrigido):**
   - **Causa:** terminais integrados em editores baseados em Electron (como VS Code) herdam `ELECTRON_RUN_AS_NODE=1`, fazendo o binário `Cypress.exe` iniciar como processo Node comum e falhar com `bad option: --smoke-test`.
   - **Correção aplicada:** os scripts `cy:run` e `cy:open` no `package.json` foram ajustados para remover `ELECTRON_RUN_AS_NODE` do ambiente do processo filho antes de invocar o Cypress, permitindo execução direta em qualquer terminal.
2. **Ausência inicial de especificações E2E e scripts separados por nível (Corrigido):**
   - **Correção aplicada:** implementada a suíte `cypress/e2e/cosmopick.cy.js` com 5 cenários ponta a ponta determinísticos e adicionados os scripts `test:unit` e `test:integration` no `package.json`.
3. **Índices únicos do PostgreSQL identificados pelos testes de integração (Corrigido durante o desenvolvimento):**
   - Os testes contra o banco real revelaram o índice parcial `uq_imagens_destaque` (`WHERE destaque`) e o índice funcional `uq_colecoes_nome` (`lower(btrim(nome))`), permitindo ajustar os serviços para preservar `destaque = false` por padrão e traduzir colisões `23505` em `HTTP 409 Conflict`.

---

## 10. Dificuldades Encontradas e Considerações Finais

- **Controle de não-determinismo e limites da API da NASA (`HTTP 429`):** o uso de `DEMO_KEY` em `api.nasa.gov/planetary/apod` possui limite restrito (30 req/hora). No sistema em produção, o problema foi contornado interrompendo retentativas em `429/403` e acionando fallback oficial em `science.nasa.gov`; nos testes de integração e E2E, o uso de mocks (`jest.spyOn` e `cy.intercept`, incluindo placeholders SVG inline para miniaturas no Cypress) garantiu execuções rápidas, determinísticas e independentes de conexão externa.
- **Isolamento de dados em banco PostgreSQL compartilhado:** tanto nos testes de integração (`jest-test-` / `[JEST] `) quanto nos testes E2E (`cypress-e2e-` / `[CYPRESS]`), utilizou-se limpeza seletiva por prefixo antes e após os testes, validando a persistência real e o `ON DELETE CASCADE` sem apagar registros criados manualmente pelo usuário.

**Considerações Finais:** o projeto **CosmoPick** cumpre todos os requisitos funcionais e de Engenharia de Testes estabelecidos no enunciado, totalizando **31 testes automatizados aprovados** (**10 unitários**, **16 de integração** e **5 E2E**) com **93,51% de cobertura de linhas** no backend.
