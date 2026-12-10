const TEMAS_NASA = require('../config/temasNasa');

const URL_APOD_PADRAO = 'https://api.nasa.gov/planetary/apod';
const URL_APOD_RESERVA = 'https://science.nasa.gov/wp-json/wp/v2/apod-basic/';
const URL_IMAGENS_PADRAO = 'https://images-api.nasa.gov/search';
const QTD_DESTAQUES = 2;
const QTD_DESCOBERTAS = 3;
const MAX_TENTATIVAS_APOD = 4;

function limparHtml(texto = '') {
  return String(texto)
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]*>/g, '')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

// Remove o rótulo "Explanation:" e o rodapé "Tomorrow's picture"
function limparDescricao(html = '') {
  const semRodape = String(html).replace(/<strong>\s*Tomorrow[\s\S]*$/i, '');
  return limparHtml(semRodape).replace(/^Explanation:\s*/i, '');
}

function ehUrlHttps(valor) {
  return typeof valor === 'string' && valor.startsWith('https://') && !valor.includes('nasa-logo');
}

function ehImagemApodValida(item) {
  return Boolean(
    item && item.media_type === 'image' && item.title && item.date &&
    (ehUrlHttps(item.hdurl) || ehUrlHttps(item.url))
  );
}

function paginaApod(data) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(data))) return '';
  return `https://apod.nasa.gov/apod/ap${data.slice(2).replaceAll('-', '')}.html`;
}

function paraImagemApod(item) {
  const urlOriginal = ehUrlHttps(item.hdurl) ? item.hdurl : item.url;
  const urlMiniatura = ehUrlHttps(item.url) ? item.url : urlOriginal;
  return {
    nasaId: item.post_id ? String(item.post_id) : `apod-${item.date}`,
    titulo: limparHtml(item.title),
    descricao: limparDescricao(item.explanation),
    data: item.date,
    urlOriginal,
    urlMiniatura,
    credito: limparHtml(item.copyright || item.credit || ''),
    textoAlternativo: limparHtml(item.alt || item.title),
    pagina: item.permalink || paginaApod(item.date),
    origem: 'destaque'
  };
}

function normalizarUrl(href) {
  return href.replace(/ /g, '%20');
}

function selecionarUrlsBiblioteca(links = []) {
  const validos = (Array.isArray(links) ? links : [])
    .filter((link) => link && link.render === 'image' && ehUrlHttps(link.href));
  if (validos.length === 0) return { urlOriginal: '', urlMiniatura: '' };

  const original =
    validos.find((l) => l.rel === 'canonical' || l.href.includes('~orig.')) ||
    validos.find((l) => l.href.includes('~large.')) ||
    validos.find((l) => l.href.includes('~medium.')) ||
    validos[0];

  const miniatura =
    validos.find((l) => l.href.includes('~medium.')) ||
    validos.find((l) => l.rel === 'preview' || l.href.includes('~thumb.')) ||
    validos.find((l) => l.href.includes('~small.')) ||
    original;

  return {
    urlOriginal: normalizarUrl(original.href),
    urlMiniatura: normalizarUrl(miniatura.href)
  };
}

function ehItemBibliotecaValido(item) {
  const meta = item && Array.isArray(item.data) ? item.data[0] : null;
  if (!meta || meta.media_type !== 'image' || !meta.nasa_id || !meta.title) return false;
  return Boolean(selecionarUrlsBiblioteca(item.links).urlOriginal);
}

function paraImagemBiblioteca(item) {
  const meta = item.data[0];
  const { urlOriginal, urlMiniatura } = selecionarUrlsBiblioteca(item.links);
  const data = typeof meta.date_created === 'string' && /^\d{4}-\d{2}-\d{2}/.test(meta.date_created)
    ? meta.date_created.slice(0, 10)
    : '';
  return {
    nasaId: String(meta.nasa_id),
    titulo: limparHtml(meta.title),
    descricao: limparDescricao(meta.description || meta.description_508 || ''),
    data,
    urlOriginal,
    urlMiniatura,
    credito: limparHtml(meta.secondary_creator || meta.photographer || meta.center || ''),
    textoAlternativo: limparHtml(meta.title),
    pagina: `https://images.nasa.gov/details/${encodeURIComponent(meta.nasa_id)}`,
    origem: 'descoberta'
  };
}

function sortear(lista, quantidade, aleatorio = Math.random) {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(aleatorio() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia.slice(0, quantidade);
}

function sortearTema(temas = TEMAS_NASA, aleatorio = Math.random) {
  return temas[Math.floor(aleatorio() * temas.length)];
}

function chavesDuplicidade(imagem) {
  return [
    `id:${String(imagem.nasaId || '').toLowerCase()}`,
    `url:${String(imagem.urlOriginal || '').toLowerCase()}`,
    `titulo:${String(imagem.titulo || '').trim().toLowerCase()}`
  ].filter((chave) => !chave.endsWith(':'));
}

function adicionarSemDuplicatas(destino, candidatas, vistas, limite) {
  for (const imagem of candidatas) {
    if (destino.length >= limite) break;
    const chaves = chavesDuplicidade(imagem);
    if (chaves.some((chave) => vistas.has(chave))) continue;
    chaves.forEach((chave) => vistas.add(chave));
    destino.push(imagem);
  }
}

async function consultarApod() {
  const url = new URL(process.env.NASA_APOD_URL || URL_APOD_PADRAO);
  url.searchParams.set('count', String(QTD_DESTAQUES));
  url.searchParams.set('api_key', (process.env.NASA_API_KEY || 'DEMO_KEY').trim());

  const resposta = await fetch(url, { signal: AbortSignal.timeout(20000) });
  if (!resposta.ok) {
    const erro = new Error(`NASA APOD respondeu HTTP ${resposta.status}`);
    erro.status = resposta.status;
    throw erro;
  }
  const dados = await resposta.json();
  if (!Array.isArray(dados)) throw new Error('Formato inesperado na resposta da NASA APOD');
  return dados.filter(ehImagemApodValida).map(paraImagemApod);
}

async function consultarApodReserva() {
  const url = new URL(URL_APOD_RESERVA);
  url.searchParams.set('per_page', '25');

  const resposta = await fetch(url, { signal: AbortSignal.timeout(20000) });
  if (!resposta.ok) throw new Error(`NASA APOD reserva respondeu HTTP ${resposta.status}`);
  const dados = await resposta.json();
  if (!Array.isArray(dados)) throw new Error('Formato inesperado na resposta da NASA APOD reserva');
  return sortear(dados.filter(ehImagemApodValida).map(paraImagemApod), QTD_DESTAQUES);
}

async function buscarDestaques() {
  const destaques = [];
  const vistas = new Set();
  let ultimoErro = null;

  for (let tentativa = 0; tentativa < MAX_TENTATIVAS_APOD && destaques.length < QTD_DESTAQUES; tentativa++) {
    try {
      const lote = await consultarApod();
      adicionarSemDuplicatas(destaques, lote, vistas, QTD_DESTAQUES);
    } catch (erro) {
      ultimoErro = erro;
      console.warn(`Tentativa ${tentativa + 1} na NASA APOD falhou: ${erro.message}`);
      if (erro.status === 429 || erro.status === 403) break;
    }
  }

  if (destaques.length < QTD_DESTAQUES) {
    try {
      const reserva = await consultarApodReserva();
      adicionarSemDuplicatas(destaques, reserva, vistas, QTD_DESTAQUES);
    } catch (erro) {
      ultimoErro = ultimoErro || erro;
      console.warn(`Fallback na NASA APOD falhou: ${erro.message}`);
    }
  }

  if (destaques.length < QTD_DESTAQUES) {
    throw ultimoErro || new Error('A NASA APOD retornou menos de 2 imagens válidas');
  }
  return destaques;
}

async function consultarBiblioteca(tema) {
  const url = new URL(process.env.NASA_IMAGES_URL || URL_IMAGENS_PADRAO);
  url.searchParams.set('q', tema.busca);
  url.searchParams.set('media_type', 'image');
  url.searchParams.set('page_size', '25');

  const resposta = await fetch(url, { signal: AbortSignal.timeout(20000) });
  if (!resposta.ok) throw new Error(`NASA Image Library respondeu HTTP ${resposta.status}`);
  const dados = await resposta.json();
  const itens = dados?.collection?.items;
  if (!Array.isArray(itens)) throw new Error('Formato inesperado na resposta da NASA Image Library');
  return itens.filter(ehItemBibliotecaValido).map(paraImagemBiblioteca);
}

async function buscarDescobertas(destaques = [], aleatorio = Math.random) {
  const temasEmbaralhados = sortear(TEMAS_NASA, TEMAS_NASA.length, aleatorio);
  let ultimoErro = null;

  for (const tema of temasEmbaralhados) {
    try {
      const candidatas = await consultarBiblioteca(tema);
      const vistas = new Set(destaques.flatMap(chavesDuplicidade));
      const unicas = [];
      adicionarSemDuplicatas(unicas, candidatas, vistas, candidatas.length);

      if (unicas.length >= QTD_DESCOBERTAS) {
        return {
          tema: tema.nome,
          descobertas: sortear(unicas, QTD_DESCOBERTAS, aleatorio)
        };
      }
    } catch (erro) {
      ultimoErro = erro;
      console.warn(`Busca na NASA Image Library para "${tema.nome}" falhou: ${erro.message}`);
    }
  }

  throw ultimoErro || new Error('A NASA Image Library retornou menos de 3 imagens válidas');
}

async function buscarImagens() {
  const destaques = await buscarDestaques();
  const { tema, descobertas } = await buscarDescobertas(destaques);
  return { tema, destaques, descobertas };
}

module.exports = {
  TEMAS_NASA,
  limparDescricao,
  ehImagemApodValida,
  paraImagemApod,
  ehItemBibliotecaValido,
  paraImagemBiblioteca,
  sortearTema,
  buscarDestaques,
  buscarDescobertas,
  buscarImagens
};
