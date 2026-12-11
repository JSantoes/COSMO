const fs = require('fs');
const path = require('path');
const request = require('supertest');
const app = require('../../src/app');
const pool = require('../../src/config/database');

const PREFIXO_NASA = 'jest-test-';
const PREFIXO_COLECAO = '[JEST] ';

const criarPayloadImagem = (sufixo = '1', extras = {}) => ({
  nasaId: `${PREFIXO_NASA}${sufixo}`,
  titulo: `Imagem Teste ${sufixo}`,
  descricao: `Descrição astronômica ${sufixo}`,
  data: '2026-12-01',
  origem: 'destaque',
  urlOriginal: `https://images-assets.nasa.gov/image/${PREFIXO_NASA}${sufixo}/orig.jpg`,
  urlMiniatura: `https://images-assets.nasa.gov/image/${PREFIXO_NASA}${sufixo}/thumb.jpg`,
  credito: 'NASA/ESA',
  ...extras
});

async function limparDadosDeTeste() {
  await pool.query('DELETE FROM colecoes WHERE nome LIKE $1', [`${PREFIXO_COLECAO}%`]);
  await pool.query('DELETE FROM imagens WHERE nasa_id LIKE $1 OR titulo LIKE $2', [
    `${PREFIXO_NASA}%`,
    '[JEST]%'
  ]);
}

beforeAll(async () => {
  const schema = fs.readFileSync(
    path.join(__dirname, '..', '..', 'database', 'schema.sql'),
    'utf8'
  );
  await pool.query(schema);
});

beforeEach(async () => {
  await limparDadosDeTeste();
});

afterAll(async () => {
  await limparDadosDeTeste();
  await pool.end();
});

describe('Biblioteca pessoal (/api/imagens)', () => {
  test('salva uma imagem no PostgreSQL apenas com metadados e URLs e consulta na biblioteca', async () => {
    const salvarRes = await request(app)
      .post('/api/imagens')
      .send(criarPayloadImagem('nebula-1'));

    expect(salvarRes.status).toBe(201);
    expect(salvarRes.body).toMatchObject({
      nasaId: `${PREFIXO_NASA}nebula-1`,
      titulo: 'Imagem Teste nebula-1',
      descricao: 'Descrição astronômica nebula-1',
      data: '2026-12-01',
      origem: 'APOD',
      urlOriginal: `https://images-assets.nasa.gov/image/${PREFIXO_NASA}nebula-1/orig.jpg`,
      urlMiniatura: `https://images-assets.nasa.gov/image/${PREFIXO_NASA}nebula-1/thumb.jpg`,
      credito: 'NASA/ESA',
      destaque: false
    });
    expect(salvarRes.body.id).toEqual(expect.any(Number));

    // Garante que nenhum caminho/arquivo local foi gravado no banco
    const dbCheck = await pool.query('SELECT caminho_local FROM imagens WHERE id = $1', [salvarRes.body.id]);
    expect(dbCheck.rows[0].caminho_local).toBeNull();

    const listaRes = await request(app).get('/api/imagens');
    expect(listaRes.status).toBe(200);
    expect(listaRes.body.some((img) => img.id === salvarRes.body.id)).toBe(true);

    const detalheRes = await request(app).get(`/api/imagens/${salvarRes.body.id}`);
    expect(detalheRes.status).toBe(200);
    expect(detalheRes.body.nasaId).toBe(`${PREFIXO_NASA}nebula-1`);
    expect(detalheRes.body.colecoes).toEqual([]);
  });

  test('impede o salvamento de imagem duplicada pelo nasaId (HTTP 409)', async () => {
    const payload = criarPayloadImagem('duplicada');
    const primeira = await request(app).post('/api/imagens').send(payload);
    expect(primeira.status).toBe(201);

    const segunda = await request(app).post('/api/imagens').send(payload);
    expect(segunda.status).toBe(409);
    expect(segunda.body.erro).toMatch(/já está salva/i);
    expect(segunda.body.imagem.id).toBe(primeira.body.id);

    const contagem = await pool.query('SELECT COUNT(*)::int AS total FROM imagens WHERE nasa_id = $1', [
      payload.nasaId
    ]);
    expect(contagem.rows[0].total).toBe(1);
  });

  test('impede duplicidade pela URL quando nasaId não está disponível', async () => {
    const semId = {
      titulo: '[JEST] Imagem sem nasaId',
      urlOriginal: 'https://images-assets.nasa.gov/image/jest-sem-id-unico.jpg'
    };
    const r1 = await request(app).post('/api/imagens').send(semId);
    expect(r1.status).toBe(201);

    const r2 = await request(app).post('/api/imagens').send(semId);
    expect(r2.status).toBe(409);
  });

  test('retorna 400 e 404 para entradas inválidas ou imagem inexistente', async () => {
    expect((await request(app).post('/api/imagens').send({ titulo: '' })).status).toBe(400);
    expect((await request(app).get('/api/imagens/abc')).status).toBe(400);
    expect((await request(app).get('/api/imagens/99999999')).status).toBe(404);
    expect((await request(app).delete('/api/imagens/99999999')).status).toBe(404);
  });

  test('atualiza uma imagem existente (HTTP 200), persiste na consulta posterior e preserva nasaId sem criar segunda imagem', async () => {
    const criada = (await request(app).post('/api/imagens').send(criarPayloadImagem('update-1'))).body;

    const putRes = await request(app)
      .put(`/api/imagens/${criada.id}`)
      .send({
        id: 999999,
        nasaId: 'tentativa-alterar-nasa-id',
        titulo: '[JEST] Nebulosa Atualizada',
        descricao: 'Descrição editada no teste de integração',
        data: '2026-12-09',
        credito: 'NASA / JWST Revisado',
        urlOriginal: 'https://images-assets.nasa.gov/image/jest-test-update-1/novo.jpg'
      });

    expect(putRes.status).toBe(200);
    expect(putRes.body).toMatchObject({
      id: criada.id,
      nasaId: criada.nasaId,
      titulo: '[JEST] Nebulosa Atualizada',
      descricao: 'Descrição editada no teste de integração',
      data: '2026-12-09',
      credito: 'NASA / JWST Revisado',
      urlOriginal: 'https://images-assets.nasa.gov/image/jest-test-update-1/novo.jpg'
    });

    // Consulta posterior confirmando persistência no PostgreSQL
    const consultaRes = await request(app).get(`/api/imagens/${criada.id}`);
    expect(consultaRes.status).toBe(200);
    expect(consultaRes.body).toMatchObject({
      id: criada.id,
      nasaId: `${PREFIXO_NASA}update-1`,
      titulo: '[JEST] Nebulosa Atualizada',
      descricao: 'Descrição editada no teste de integração',
      data: '2026-12-09',
      credito: 'NASA / JWST Revisado'
    });

    // Garante que não foi criada uma segunda imagem nem alterado o nasa_id no banco
    const contagem = await pool.query(
      'SELECT COUNT(*)::int AS total FROM imagens WHERE nasa_id LIKE $1 OR titulo = $2',
      [`${PREFIXO_NASA}update-%`, '[JEST] Nebulosa Atualizada']
    );
    expect(contagem.rows[0].total).toBe(1);
  });

  test('retorna 404 ao atualizar imagem inexistente e 400 para dados ou ID inválidos no PUT', async () => {
    const criada = (await request(app).post('/api/imagens').send(criarPayloadImagem('update-erros'))).body;

    expect(
      (await request(app).put('/api/imagens/99999999').send({ titulo: 'Não existe' })).status
    ).toBe(404);
    expect(
      (await request(app).put('/api/imagens/abc').send({ titulo: 'ID inválido' })).status
    ).toBe(400);
    expect(
      (await request(app).put(`/api/imagens/${criada.id}`).send({ titulo: '   ' })).status
    ).toBe(400);
    expect(
      (await request(app).put(`/api/imagens/${criada.id}`).send({
        titulo: 'Título válido',
        urlOriginal: 'url-invalida'
      })).status
    ).toBe(400);
    expect(
      (await request(app).put(`/api/imagens/${criada.id}`).send({
        titulo: 'Título válido',
        data: '2026-99-99'
      })).status
    ).toBe(400);
  });

  test('preserva os relacionamentos da imagem com suas coleções após a atualização', async () => {
    const img = (await request(app).post('/api/imagens').send(criarPayloadImagem('update-rel'))).body;
    const col1 = (await request(app).post('/api/colecoes').send({ nome: `${PREFIXO_COLECAO}Update Rel 1` })).body;
    const col2 = (await request(app).post('/api/colecoes').send({ nome: `${PREFIXO_COLECAO}Update Rel 2` })).body;

    await request(app).post(`/api/colecoes/${col1.id}/imagens`).send({ imagemId: img.id });
    await request(app).post(`/api/colecoes/${col2.id}/imagens`).send({ imagemId: img.id });

    const putRes = await request(app)
      .put(`/api/imagens/${img.id}`)
      .send({
        titulo: '[JEST] Imagem Com Coleções Preservadas',
        descricao: 'Metadados atualizados mantendo vínculos'
      });
    expect(putRes.status).toBe(200);

    const imgDetalhe = await request(app).get(`/api/imagens/${img.id}`);
    expect(imgDetalhe.status).toBe(200);
    expect(imgDetalhe.body.colecoes.map((c) => c.id).sort()).toEqual([col1.id, col2.id].sort());

    const col1Detalhe = await request(app).get(`/api/colecoes/${col1.id}`);
    expect(col1Detalhe.body.imagens).toHaveLength(1);
    expect(col1Detalhe.body.imagens[0].titulo).toBe('[JEST] Imagem Com Coleções Preservadas');
  });
});

describe('Coleções pessoais e relacionamentos (/api/colecoes)', () => {
  test('cria, lista, detalha, edita e exclui uma coleção', async () => {
    const criarRes = await request(app)
      .post('/api/colecoes')
      .send({ nome: `${PREFIXO_COLECAO}Galáxias`, descricao: 'Coleção inicial' });

    expect(criarRes.status).toBe(201);
    expect(criarRes.body).toMatchObject({
      nome: `${PREFIXO_COLECAO}Galáxias`,
      descricao: 'Coleção inicial',
      totalImagens: 0
    });
    const colecaoId = criarRes.body.id;

    const listarRes = await request(app).get('/api/colecoes');
    expect(listarRes.status).toBe(200);
    expect(listarRes.body.some((c) => c.id === colecaoId)).toBe(true);

    const editarRes = await request(app)
      .put(`/api/colecoes/${colecaoId}`)
      .send({ nome: `${PREFIXO_COLECAO}Galáxias Espirais`, descricao: 'Descrição atualizada' });
    expect(editarRes.status).toBe(200);
    expect(editarRes.body.nome).toBe(`${PREFIXO_COLECAO}Galáxias Espirais`);
    expect(editarRes.body.descricao).toBe('Descrição atualizada');

    const detalheRes = await request(app).get(`/api/colecoes/${colecaoId}`);
    expect(detalheRes.status).toBe(200);
    expect(detalheRes.body.imagens).toEqual([]);

    const excluirRes = await request(app).delete(`/api/colecoes/${colecaoId}`);
    expect(excluirRes.status).toBe(200);

    const aposExcluir = await request(app).get(`/api/colecoes/${colecaoId}`);
    expect(aposExcluir.status).toBe(404);
  });

  test('permite associar uma imagem a múltiplas coleções, impede duplicata na mesma coleção e desvincula sem apagar da biblioteca', async () => {
    const img = (await request(app).post('/api/imagens').send(criarPayloadImagem('multi'))).body;
    const colA = (await request(app).post('/api/colecoes').send({ nome: `${PREFIXO_COLECAO}Coleção A` })).body;
    const colB = (await request(app).post('/api/colecoes').send({ nome: `${PREFIXO_COLECAO}Coleção B` })).body;

    const vincA = await request(app).post(`/api/colecoes/${colA.id}/imagens`).send({ imagemId: img.id });
    const vincB = await request(app).post(`/api/colecoes/${colB.id}/imagens`).send({ imagemId: img.id });
    expect(vincA.status).toBe(201);
    expect(vincB.status).toBe(201);

    // Tentativa duplicada na mesma coleção
    const vincDuplicado = await request(app).post(`/api/colecoes/${colA.id}/imagens`).send({ imagemId: img.id });
    expect(vincDuplicado.status).toBe(409);

    // A imagem pertence às duas coleções
    const imgDetalhe = await request(app).get(`/api/imagens/${img.id}`);
    expect(imgDetalhe.body.colecoes).toHaveLength(2);

    // Remover da Coleção A não exclui da biblioteca nem da Coleção B
    const desvinc = await request(app).delete(`/api/colecoes/${colA.id}/imagens/${img.id}`);
    expect(desvinc.status).toBe(200);

    const colADetalhe = await request(app).get(`/api/colecoes/${colA.id}`);
    const colBDetalhe = await request(app).get(`/api/colecoes/${colB.id}`);
    expect(colADetalhe.body.imagens).toHaveLength(0);
    expect(colBDetalhe.body.imagens).toHaveLength(1);

    const aindaNaBiblioteca = await request(app).get(`/api/imagens/${img.id}`);
    expect(aindaNaBiblioteca.status).toBe(200);
  });

  test('mantém integridade referencial (CASCADE) ao excluir imagem ou coleção', async () => {
    const img1 = (await request(app).post('/api/imagens').send(criarPayloadImagem('cascade-1'))).body;
    const img2 = (await request(app).post('/api/imagens').send(criarPayloadImagem('cascade-2'))).body;
    const col1 = (await request(app).post('/api/colecoes').send({ nome: `${PREFIXO_COLECAO}Cascade 1` })).body;
    const col2 = (await request(app).post('/api/colecoes').send({ nome: `${PREFIXO_COLECAO}Cascade 2` })).body;

    await request(app).post(`/api/colecoes/${col1.id}/imagens`).send({ imagemId: img1.id });
    await request(app).post(`/api/colecoes/${col1.id}/imagens`).send({ imagemId: img2.id });
    await request(app).post(`/api/colecoes/${col2.id}/imagens`).send({ imagemId: img1.id });

    // Excluir img1 da biblioteca remove automaticamente os relacionamentos em col1 e col2
    const delImg = await request(app).delete(`/api/imagens/${img1.id}`);
    expect(delImg.status).toBe(200);

    const vinculosImg1 = await pool.query(
      'SELECT COUNT(*)::int AS total FROM colecao_imagens WHERE imagem_id = $1',
      [img1.id]
    );
    expect(vinculosImg1.rows[0].total).toBe(0);

    const col1Apos = await request(app).get(`/api/colecoes/${col1.id}`);
    expect(col1Apos.body.imagens.map((i) => i.id)).toEqual([img2.id]);

    // Excluir col1 remove o relacionamento com img2, mas mantém img2 salva na biblioteca
    await request(app).delete(`/api/colecoes/${col1.id}`);
    const vinculosCol1 = await pool.query(
      'SELECT COUNT(*)::int AS total FROM colecao_imagens WHERE colecao_id = $1',
      [col1.id]
    );
    expect(vinculosCol1.rows[0].total).toBe(0);

    const img2Viva = await request(app).get(`/api/imagens/${img2.id}`);
    expect(img2Viva.status).toBe(200);
  });

  test('impede coleções com nomes duplicados (HTTP 409)', async () => {
    const r1 = await request(app).post('/api/colecoes').send({ nome: `${PREFIXO_COLECAO}Duplicada` });
    expect(r1.status).toBe(201);
    const r2 = await request(app).post('/api/colecoes').send({ nome: `  ${PREFIXO_COLECAO}duplicada  ` });
    expect(r2.status).toBe(409);
  });

  test('retorna 404 ao associar ou remover com coleção/imagem inexistente', async () => {
    const col = (await request(app).post('/api/colecoes').send({ nome: `${PREFIXO_COLECAO}Erros` })).body;
    expect((await request(app).post('/api/colecoes/99999999/imagens').send({ imagemId: 1 })).status).toBe(404);
    expect((await request(app).post(`/api/colecoes/${col.id}/imagens`).send({ imagemId: 99999999 })).status).toBe(404);
    expect((await request(app).delete(`/api/colecoes/${col.id}/imagens/99999999`)).status).toBe(404);
    expect((await request(app).put('/api/colecoes/99999999').send({ nome: 'Teste' })).status).toBe(404);
    expect((await request(app).delete('/api/colecoes/99999999')).status).toBe(404);
  });
});
