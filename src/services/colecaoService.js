const pool = require('../config/database');
const { paraImagemSalva } = require('./bibliotecaService');
const { ErroAplicacao, validarIdPositivo } = require('../utils/erros');

function paraColecao(linha) {
  return {
    id: linha.id,
    nome: linha.nome,
    descricao: linha.descricao || '',
    criadoEm: linha.criado_em,
    totalImagens: Number(linha.total_imagens || 0)
  };
}

function validarDadosColecao(dados = {}) {
  const nome = String(dados.nome || '').trim();
  if (!nome) throw new ErroAplicacao('O nome da coleção é obrigatório.', 400);
  if (nome.length > 100) throw new ErroAplicacao('O nome da coleção deve ter no máximo 100 caracteres.', 400);

  const descricaoTexto = dados.descricao !== undefined && dados.descricao !== null
    ? String(dados.descricao).trim()
    : '';
  const descricao = descricaoTexto || null;

  return { nome, descricao };
}

async function listarColecoes() {
  const { rows } = await pool.query(
    `SELECT c.id, c.nome, c.descricao, c.criado_em,
            COUNT(ci.imagem_id)::int AS total_imagens
       FROM colecoes c
       LEFT JOIN colecao_imagens ci ON ci.colecao_id = c.id
      GROUP BY c.id
      ORDER BY c.criado_em DESC, c.id DESC`
  );
  return rows.map(paraColecao);
}

async function buscarColecaoPorId(id) {
  const colecaoId = validarIdPositivo(id, 'ID da coleção');
  const { rows } = await pool.query(
    'SELECT id, nome, descricao, criado_em FROM colecoes WHERE id = $1',
    [colecaoId]
  );
  if (rows.length === 0) throw new ErroAplicacao('Coleção não encontrada.', 404);

  const imagensRes = await pool.query(
    `SELECT i.id, i.nasa_id, i.titulo, i.descricao, i.data_referencia, i.origem,
            i.url_original, i.url_miniatura, i.credito, i.destaque, i.salvo_em
       FROM imagens i
       JOIN colecao_imagens ci ON ci.imagem_id = i.id
      WHERE ci.colecao_id = $1
      ORDER BY i.salvo_em DESC, i.id DESC`,
    [colecaoId]
  );

  const imagens = imagensRes.rows.map(paraImagemSalva);
  return {
    ...paraColecao({ ...rows[0], total_imagens: imagens.length }),
    imagens
  };
}

async function criarColecao(dados) {
  const { nome, descricao } = validarDadosColecao(dados);
  try {
    const { rows } = await pool.query(
      `INSERT INTO colecoes (nome, descricao)
       VALUES ($1, $2)
       RETURNING id, nome, descricao, criado_em`,
      [nome, descricao]
    );
    return paraColecao({ ...rows[0], total_imagens: 0 });
  } catch (erro) {
    if (erro.code === '23505') {
      throw new ErroAplicacao('Já existe uma coleção com este nome.', 409);
    }
    throw erro;
  }
}

async function atualizarColecao(id, dados) {
  const colecaoId = validarIdPositivo(id, 'ID da coleção');
  const { nome, descricao } = validarDadosColecao(dados);

  let rows;
  try {
    ({ rows } = await pool.query(
      `UPDATE colecoes
          SET nome = $1, descricao = $2
        WHERE id = $3
        RETURNING id, nome, descricao, criado_em`,
      [nome, descricao, colecaoId]
    ));
  } catch (erro) {
    if (erro.code === '23505') {
      throw new ErroAplicacao('Já existe uma coleção com este nome.', 409);
    }
    throw erro;
  }
  if (rows.length === 0) throw new ErroAplicacao('Coleção não encontrada.', 404);

  const totalRes = await pool.query(
    'SELECT COUNT(*)::int AS total_imagens FROM colecao_imagens WHERE colecao_id = $1',
    [colecaoId]
  );
  return paraColecao({ ...rows[0], total_imagens: totalRes.rows[0].total_imagens });
}

async function excluirColecao(id) {
  const colecaoId = validarIdPositivo(id, 'ID da coleção');
  const { rowCount } = await pool.query('DELETE FROM colecoes WHERE id = $1', [colecaoId]);
  if (rowCount === 0) throw new ErroAplicacao('Coleção não encontrada.', 404);
}

async function adicionarImagemNaColecao(idColecao, idImagem) {
  const colecaoId = validarIdPositivo(idColecao, 'ID da coleção');
  const imagemId = validarIdPositivo(idImagem, 'ID da imagem');

  const colecaoRes = await pool.query('SELECT id FROM colecoes WHERE id = $1', [colecaoId]);
  if (colecaoRes.rows.length === 0) throw new ErroAplicacao('Coleção não encontrada.', 404);

  const imagemRes = await pool.query('SELECT id FROM imagens WHERE id = $1', [imagemId]);
  if (imagemRes.rows.length === 0) throw new ErroAplicacao('Imagem não encontrada na biblioteca.', 404);

  try {
    await pool.query(
      'INSERT INTO colecao_imagens (colecao_id, imagem_id) VALUES ($1, $2)',
      [colecaoId, imagemId]
    );
    return { colecaoId, imagemId };
  } catch (erro) {
    if (erro.code === '23505') {
      throw new ErroAplicacao('Esta imagem já faz parte da coleção.', 409);
    }
    throw erro;
  }
}

async function removerImagemDaColecao(idColecao, idImagem) {
  const colecaoId = validarIdPositivo(idColecao, 'ID da coleção');
  const imagemId = validarIdPositivo(idImagem, 'ID da imagem');

  const { rowCount } = await pool.query(
    'DELETE FROM colecao_imagens WHERE colecao_id = $1 AND imagem_id = $2',
    [colecaoId, imagemId]
  );
  if (rowCount === 0) throw new ErroAplicacao('A imagem não está associada a esta coleção.', 404);
}

module.exports = {
  validarDadosColecao,
  listarColecoes,
  buscarColecaoPorId,
  criarColecao,
  atualizarColecao,
  excluirColecao,
  adicionarImagemNaColecao,
  removerImagemDaColecao
};
