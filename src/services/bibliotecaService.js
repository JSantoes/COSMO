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

function validarDataIsoOpcional(valor) {
  const texto = String(valor ?? '').trim();
  if (!texto) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(texto)) {
    throw new ErroAplicacao('A data de publicação deve estar no formato AAAA-MM-DD.', 400);
  }
  const data = new Date(`${texto}T00:00:00Z`);
  if (Number.isNaN(data.getTime()) || data.toISOString().slice(0, 10) !== texto) {
    throw new ErroAplicacao('A data de publicação informada é inválida.', 400);
  }
  return texto;
}

function prepararAtualizacaoImagem(dados = {}, imagemAtual) {
  if (!dados || typeof dados !== 'object' || Array.isArray(dados)) {
    throw new ErroAplicacao('Dados de atualização inválidos.', 400);
  }

  const titulo = String(dados.titulo ?? '').trim();
  if (!titulo) throw new ErroAplicacao('O título da imagem é obrigatório.', 400);
  if (titulo.length > 255) throw new ErroAplicacao('O título deve ter no máximo 255 caracteres.', 400);

  const temUrlOriginal = dados.urlOriginal !== undefined || dados.url_original !== undefined;
  const urlOriginal = temUrlOriginal
    ? String(dados.urlOriginal ?? dados.url_original ?? '').trim()
    : imagemAtual.urlOriginal;
  if (!urlOriginal || !/^https?:\/\/\S+$/i.test(urlOriginal)) {
    throw new ErroAplicacao('A URL da imagem é obrigatória e deve ser válida.', 400);
  }

  const temUrlMiniatura = dados.urlMiniatura !== undefined || dados.url_miniatura !== undefined;
  let urlMiniatura;
  if (temUrlMiniatura) {
    const minBruta = String(dados.urlMiniatura ?? dados.url_miniatura ?? '').trim();
    if (!minBruta) {
      urlMiniatura = urlOriginal;
    } else if (!/^https?:\/\/\S+$/i.test(minBruta)) {
      throw new ErroAplicacao('A URL da miniatura deve ser válida.', 400);
    } else {
      urlMiniatura = minBruta;
    }
  } else if (temUrlOriginal && imagemAtual.urlMiniatura === imagemAtual.urlOriginal) {
    urlMiniatura = urlOriginal;
  } else {
    urlMiniatura = imagemAtual.urlMiniatura || urlOriginal;
  }

  const temData = dados.data !== undefined || dados.data_referencia !== undefined;
  const dataReferencia = temData
    ? validarDataIsoOpcional(dados.data ?? dados.data_referencia)
    : (imagemAtual.data || null);

  const descricao = dados.descricao !== undefined
    ? (dados.descricao !== null && String(dados.descricao).trim() ? String(dados.descricao).trim() : null)
    : (imagemAtual.descricao || null);

  const credito = dados.credito !== undefined
    ? (dados.credito !== null && String(dados.credito).trim() ? String(dados.credito).trim() : null)
    : (imagemAtual.credito || null);

  const origem = dados.origem !== undefined && String(dados.origem).trim()
    ? normalizarOrigem(dados.origem)
    : (imagemAtual.origem || 'NASA');

  // Campos internos e identificadores (id, nasaId, salvoEm, destaque) são preservados da imagem atual
  return {
    id: imagemAtual.id,
    nasaId: imagemAtual.nasaId,
    salvoEm: imagemAtual.salvoEm,
    destaque: Boolean(imagemAtual.destaque),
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

async function atualizarImagem(id, dados) {
  const imagemId = validarIdPositivo(id, 'ID da imagem');
  const atualRes = await pool.query(
    `SELECT id, nasa_id, titulo, descricao, data_referencia, origem,
            url_original, url_miniatura, credito, destaque, salvo_em
       FROM imagens
      WHERE id = $1`,
    [imagemId]
  );
  if (atualRes.rows.length === 0) {
    throw new ErroAplicacao('Imagem não encontrada na biblioteca.', 404);
  }

  const imagemAtual = paraImagemSalva(atualRes.rows[0]);
  const preparada = prepararAtualizacaoImagem(dados, imagemAtual);

  const { rows } = await pool.query(
    `UPDATE imagens
        SET titulo = $1,
            descricao = $2,
            data_referencia = $3,
            origem = $4,
            url_original = $5,
            url_miniatura = $6,
            credito = $7
      WHERE id = $8
      RETURNING id, nasa_id, titulo, descricao, data_referencia, origem,
                url_original, url_miniatura, credito, destaque, salvo_em`,
    [
      preparada.titulo,
      preparada.descricao,
      preparada.dataReferencia,
      preparada.origem,
      preparada.urlOriginal,
      preparada.urlMiniatura,
      preparada.credito,
      imagemId
    ]
  );

  return paraImagemSalva(rows[0]);
}

async function removerImagem(id) {
  const imagemId = validarIdPositivo(id, 'ID da imagem');
  const { rowCount } = await pool.query('DELETE FROM imagens WHERE id = $1', [imagemId]);
  if (rowCount === 0) throw new ErroAplicacao('Imagem não encontrada na biblioteca.', 404);
}

module.exports = {
  paraImagemSalva,
  normalizarDadosImagem,
  prepararAtualizacaoImagem,
  listarImagensSalvas,
  buscarImagemPorId,
  salvarImagem,
  atualizarImagem,
  removerImagem
};
