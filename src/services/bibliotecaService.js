const crypto = require('crypto');
const pool = require('../config/database');
const { ErroAplicacao, validarIdPositivo } = require('../utils/erros');

function formatarDataIso(valor) {
  if (!valor) return '';
  if (valor instanceof Date) return valor.toISOString().slice(0, 10);
  return String(valor).slice(0, 10);
}

function paraImagemSalva(linha) {
  return {
    id: linha.id,
    nasaId: linha.nasa_id,
    titulo: linha.titulo,
    descricao: linha.descricao || '',
    data: formatarDataIso(linha.data_referencia),
    origem: linha.origem || 'NASA',
    urlOriginal: linha.url_original,
    urlMiniatura: linha.url_miniatura || linha.url_original,
    credito: linha.credito || '',
    destaque: Boolean(linha.destaque),
    salvoEm: linha.salvo_em
  };
}

function normalizarOrigem(origem) {
  const texto = String(origem || '').trim();
  if (!texto) return 'NASA';
  if (texto === 'destaque' || texto.toUpperCase() === 'APOD') return 'APOD';
  if (texto === 'descoberta' || texto === 'NASA Image Library') return 'NASA Image Library';
  return texto.slice(0, 50);
}

function normalizarDadosImagem(dados = {}) {
  const titulo = String(dados.titulo || '').trim();
  if (!titulo) throw new ErroAplicacao('O título da imagem é obrigatório.', 400);
  if (titulo.length > 255) throw new ErroAplicacao('O título deve ter no máximo 255 caracteres.', 400);

  const urlOriginal = String(dados.urlOriginal || dados.url_original || '').trim();
  if (!urlOriginal || !/^https?:\/\/\S+$/i.test(urlOriginal)) {
    throw new ErroAplicacao('A URL da imagem é obrigatória e deve ser válida.', 400);
  }

  const urlMiniaturaBruta = String(dados.urlMiniatura || dados.url_miniatura || '').trim();
  const urlMiniatura = /^https?:\/\/\S+$/i.test(urlMiniaturaBruta) ? urlMiniaturaBruta : urlOriginal;

  const nasaIdBruto = String(dados.nasaId || dados.nasa_id || '').trim();
  const nasaId = nasaIdBruto
    ? nasaIdBruto.slice(0, 150)
    : `url:${crypto.createHash('sha256').update(urlOriginal).digest('hex').slice(0, 32)}`;

  const dataBruta = String(dados.data || dados.data_referencia || '').trim();
  const dataReferencia = /^\d{4}-\d{2}-\d{2}$/.test(dataBruta) ? dataBruta : null;

  const descricao = dados.descricao ? String(dados.descricao).trim() : null;
  const credito = dados.credito ? String(dados.credito).trim() : null;
  const origem = normalizarOrigem(dados.origem);

  return {
    nasaId,
    titulo,
    descricao,
    dataReferencia,
    origem,
    urlOriginal,
    urlMiniatura,
    credito
  };
}

async function listarImagensSalvas() {
  const { rows } = await pool.query(
    `SELECT id, nasa_id, titulo, descricao, data_referencia, origem,
            url_original, url_miniatura, credito, destaque, salvo_em
       FROM imagens
      ORDER BY salvo_em DESC, id DESC`
  );
  return rows.map(paraImagemSalva);
}

async function buscarImagemPorId(id) {
  const imagemId = validarIdPositivo(id, 'ID da imagem');
  const { rows } = await pool.query(
    `SELECT id, nasa_id, titulo, descricao, data_referencia, origem,
            url_original, url_miniatura, credito, destaque, salvo_em
       FROM imagens
      WHERE id = $1`,
    [imagemId]
  );
  if (rows.length === 0) throw new ErroAplicacao('Imagem não encontrada na biblioteca.', 404);

  const colecoesRes = await pool.query(
    `SELECT c.id, c.nome
       FROM colecoes c
       JOIN colecao_imagens ci ON ci.colecao_id = c.id
      WHERE ci.imagem_id = $1
      ORDER BY c.nome ASC`,
    [imagemId]
  );

  return { ...paraImagemSalva(rows[0]), colecoes: colecoesRes.rows };
}

async function buscarPorNasaId(nasaId) {
  const { rows } = await pool.query(
    `SELECT id, nasa_id, titulo, descricao, data_referencia, origem,
            url_original, url_miniatura, credito, destaque, salvo_em
       FROM imagens
      WHERE nasa_id = $1`,
    [nasaId]
  );
  return rows[0] ? paraImagemSalva(rows[0]) : null;
}

async function salvarImagem(dados) {
  const normalizada = normalizarDadosImagem(dados);

  const existente = await buscarPorNasaId(normalizada.nasaId);
  if (existente) {
    throw new ErroAplicacao('Esta imagem já está salva na biblioteca.', 409, { imagem: existente });
  }

  try {
    const { rows } = await pool.query(
      `INSERT INTO imagens
        (nasa_id, titulo, descricao, data_referencia, origem, url_original, url_miniatura, credito)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING id, nasa_id, titulo, descricao, data_referencia, origem,
                 url_original, url_miniatura, credito, destaque, salvo_em`,
      [
        normalizada.nasaId,
        normalizada.titulo,
        normalizada.descricao,
        normalizada.dataReferencia,
        normalizada.origem,
        normalizada.urlOriginal,
        normalizada.urlMiniatura,
        normalizada.credito
      ]
    );
    return paraImagemSalva(rows[0]);
  } catch (erro) {
    if (erro.code === '23505') {
      const jaSalva = await buscarPorNasaId(normalizada.nasaId);
      throw new ErroAplicacao('Esta imagem já está salva na biblioteca.', 409, jaSalva ? { imagem: jaSalva } : undefined);
    }
    throw erro;
  }
}

async function removerImagem(id) {
  const imagemId = validarIdPositivo(id, 'ID da imagem');
  const { rowCount } = await pool.query('DELETE FROM imagens WHERE id = $1', [imagemId]);
  if (rowCount === 0) throw new ErroAplicacao('Imagem não encontrada na biblioteca.', 404);
}

module.exports = {
  paraImagemSalva,
  normalizarDadosImagem,
  listarImagensSalvas,
  buscarImagemPorId,
  salvarImagem,
  removerImagem
};
