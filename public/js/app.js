const destaquesEl = document.getElementById('destaques');
const descobertasEl = document.getElementById('descobertas');
const temaEl = document.getElementById('tema-descobertas');
const statusEl = document.getElementById('status');
const notificacaoEl = document.getElementById('notificacao');
const botaoAtualizar = document.getElementById('atualizar');

const abaBibliotecaEl = document.getElementById('aba-biblioteca');
const abaColecoesEl = document.getElementById('aba-colecoes');
const listaBibliotecaEl = document.getElementById('lista-biblioteca');
const bibliotecaVaziaEl = document.getElementById('biblioteca-vazia');

const colecoesListagemEl = document.getElementById('colecoes-listagem');
const listaColecoesEl = document.getElementById('lista-colecoes');
const colecoesVaziaEl = document.getElementById('colecoes-vazia');
const colecaoDetalheEl = document.getElementById('colecao-detalhe');
const colecaoDetalheNomeEl = document.getElementById('colecao-detalhe-nome');
const colecaoDetalheDescEl = document.getElementById('colecao-detalhe-descricao');
const colecaoDetalheImagensEl = document.getElementById('colecao-detalhe-imagens');
const colecaoImagensVaziaEl = document.getElementById('colecao-imagens-vazia');
const selectImagemColecaoEl = document.getElementById('select-imagem-colecao');

const estado = {
  abaAtual: 'explorar',
  destaques: [],
  descobertas: [],
  biblioteca: [],
  porNasaId: new Map(),
  colecoes: [],
  colecaoAberta: null,
  editandoColecaoId: null,
  editandoImagemId: null,
  imagemParaVincular: null
};

let timerNotificacao = null;

function notificar(mensagem, erro = false) {
  notificacaoEl.textContent = mensagem;
  notificacaoEl.classList.toggle('erro', erro);
  notificacaoEl.hidden = false;
  clearTimeout(timerNotificacao);
  timerNotificacao = setTimeout(() => { notificacaoEl.hidden = true; }, 4500);
}

async function api(url, opcoes = {}) {
  const config = { ...opcoes };
  if (config.body && typeof config.body === 'object') {
    config.headers = { 'Content-Type': 'application/json', ...config.headers };
    config.body = JSON.stringify(config.body);
  }
  const resposta = await fetch(url, config);
  const dados = await resposta.json().catch(() => ({}));
  if (!resposta.ok) {
    const erro = new Error(dados.erro || 'Operação não concluída.');
    erro.status = resposta.status;
    erro.dados = dados;
    throw erro;
  }
  return dados;
}

function formatarData(data) {
  if (!data) return '';
  const texto = String(data).slice(0, 10);
  const parsed = new Date(`${texto}T00:00:00`);
  return Number.isNaN(parsed.getTime()) ? '' : parsed.toLocaleDateString('pt-BR');
}

function montarMetadados(imagem) {
  const partes = [];
  const data = formatarData(imagem.data);
  if (data) partes.push(data);
  if (imagem.origem && imagem.origem !== 'destaque' && imagem.origem !== 'descoberta') {
    partes.push(imagem.origem);
  }
  if (imagem.credito) partes.push(`Crédito: ${imagem.credito}`);
  return partes.join(' · ');
}

function criar(tag, texto, classe) {
  const elemento = document.createElement(tag);
  if (texto) elemento.textContent = texto;
  if (classe) elemento.className = classe;
  return elemento;
}

function mostrarImagem(img, imagem) {
  img.alt = imagem.textoAlternativo || imagem.titulo;
  img.onerror = () => { img.onerror = null; img.src = imagem.urlOriginal; };
  img.src = imagem.urlMiniatura || imagem.urlOriginal;
}

function buscarSalva(imagem) {
  if (imagem.id && estado.biblioteca.some((item) => item.id === imagem.id)) {
    return estado.biblioteca.find((item) => item.id === imagem.id);
  }
  return imagem.nasaId ? estado.porNasaId.get(String(imagem.nasaId)) || null : null;
}

function atualizarIndicesBiblioteca(lista) {
  estado.biblioteca = lista;
  estado.porNasaId = new Map(lista.map((item) => [String(item.nasaId), item]));
  abaBibliotecaEl.textContent = `Biblioteca (${lista.length})`;
}

function atualizarContadorColecoes() {
  abaColecoesEl.textContent = `Coleções (${estado.colecoes.length})`;
}

function alternarAba(nomeAba) {
  estado.abaAtual = nomeAba;
  document.querySelectorAll('.aba').forEach((btn) => {
    btn.classList.toggle('ativa', btn.dataset.aba === nomeAba);
  });
  document.getElementById('visao-explorar').hidden = nomeAba !== 'explorar';
  document.getElementById('visao-biblioteca').hidden = nomeAba !== 'biblioteca';
  document.getElementById('visao-colecoes').hidden = nomeAba !== 'colecoes';
}

function abrirDetalhes(imagem) {
  const salva = buscarSalva(imagem);
  const exibida = salva || imagem;
  const dialog = document.getElementById('detalhes');
  document.getElementById('detalhe-status-salva').hidden = !salva;
  mostrarImagem(document.getElementById('detalhe-imagem'), exibida);
  document.getElementById('detalhe-titulo').textContent = exibida.titulo;
  document.getElementById('detalhe-info').textContent =
    montarMetadados(exibida) || 'Data e crédito não informados';
  document.getElementById('detalhe-descricao').textContent = exibida.descricao || '';

  const acoesEl = document.getElementById('detalhe-acoes');
  const botaoSalvar = criar(
    'button',
    salva ? 'Remover da biblioteca' : 'Salvar na biblioteca',
    salva ? 'botao-perigo' : ''
  );
  botaoSalvar.type = 'button';
  botaoSalvar.onclick = async () => {
    if (salva) {
      await removerDaBiblioteca(salva.id);
      dialog.close();
    } else {
      await salvarNaBiblioteca(imagem);
      abrirDetalhes(imagem);
    }
  };
  acoesEl.replaceChildren(botaoSalvar);

  if (salva) {
    const botaoEditar = criar('button', 'Editar', 'botao-secundario');
    botaoEditar.type = 'button';
    botaoEditar.onclick = () => abrirModalImagem(salva);

    const botaoColecao = criar('button', 'Adicionar à coleção', 'botao-secundario');
    botaoColecao.type = 'button';
    botaoColecao.onclick = () => abrirModalVincular(salva);
    acoesEl.append(botaoEditar, botaoColecao);
  }

  if (!dialog.open) dialog.showModal();
}

function criarCardExplorar(imagem) {
  const salva = buscarSalva(imagem);
  const card = criar('article', '', 'card');
  const foto = criar('img');
  mostrarImagem(foto, imagem);

  const corpo = criar('div', '', 'card-corpo');
  if (salva) corpo.append(criar('span', '✓ Salva na biblioteca', 'selo-salva'));
  corpo.append(criar('h3', imagem.titulo));

  const meta = montarMetadados(imagem);
  if (meta) corpo.append(criar('p', meta, 'meta'));

  const descricao = imagem.descricao || '';
  const resumo = descricao.length > 140 ? `${descricao.slice(0, 140)}…` : descricao;
  if (resumo) corpo.append(criar('p', resumo));

  const acoes = criar('div', '', 'acoes-card');
  const botaoDetalhes = criar('button', 'Ver detalhes', 'botao-secundario');
  botaoDetalhes.type = 'button';
  botaoDetalhes.onclick = () => abrirDetalhes(imagem);

  const botaoBiblioteca = criar(
    'button',
    salva ? 'Remover da biblioteca' : 'Salvar na biblioteca',
    salva ? 'botao-salva' : ''
  );
  botaoBiblioteca.type = 'button';
  botaoBiblioteca.onclick = () => (salva ? removerDaBiblioteca(salva.id) : salvarNaBiblioteca(imagem));

  acoes.append(botaoBiblioteca, botaoDetalhes);
  corpo.append(acoes);
  card.append(foto, corpo);
  return card;
}

function criarCardBiblioteca(imagem) {
  const card = criar('article', '', 'card');
  const foto = criar('img');
  mostrarImagem(foto, imagem);

  const corpo = criar('div', '', 'card-corpo');
  corpo.append(criar('h3', imagem.titulo));
  const meta = montarMetadados(imagem);
  if (meta) corpo.append(criar('p', meta, 'meta'));

  const acoes = criar('div', '', 'acoes-card');
  const botaoDetalhes = criar('button', 'Ver detalhes', 'botao-secundario');
  botaoDetalhes.type = 'button';
  botaoDetalhes.onclick = () => abrirDetalhes(imagem);

  const botaoEditar = criar('button', 'Editar', 'botao-secundario');
  botaoEditar.type = 'button';
  botaoEditar.onclick = () => abrirModalImagem(imagem);

  const botaoColecao = criar('button', 'Adicionar à coleção');
  botaoColecao.type = 'button';
  botaoColecao.onclick = () => abrirModalVincular(imagem);

  const botaoExcluir = criar('button', 'Excluir', 'botao-perigo');
  botaoExcluir.type = 'button';
  botaoExcluir.onclick = () => removerDaBiblioteca(imagem.id);

  acoes.append(botaoDetalhes, botaoEditar, botaoColecao, botaoExcluir);
  corpo.append(acoes);
  card.append(foto, corpo);
  return card;
}

function criarCardImagemColecao(imagem, colecaoId) {
  const card = criar('article', '', 'card');
  const foto = criar('img');
  mostrarImagem(foto, imagem);

  const corpo = criar('div', '', 'card-corpo');
  corpo.append(criar('h3', imagem.titulo));
  const meta = montarMetadados(imagem);
  if (meta) corpo.append(criar('p', meta, 'meta'));

  const acoes = criar('div', '', 'acoes-card');
  const botaoDetalhes = criar('button', 'Ver detalhes', 'botao-secundario');
  botaoDetalhes.type = 'button';
  botaoDetalhes.onclick = () => abrirDetalhes(imagem);

  const botaoDesvincular = criar('button', 'Remover da coleção', 'botao-perigo');
  botaoDesvincular.type = 'button';
  botaoDesvincular.onclick = () => removerImagemDeColecao(colecaoId, imagem.id);

  acoes.append(botaoDetalhes, botaoDesvincular);
  corpo.append(acoes);
  card.append(foto, corpo);
  return card;
}

function criarCardColecao(colecao) {
  const card = criar('article', '', 'card');
  const corpo = criar('div', '', 'card-corpo');
  corpo.append(criar('h3', colecao.nome));

  const qtd = colecao.totalImagens === 1 ? '1 imagem' : `${colecao.totalImagens} imagens`;
  const criada = formatarData(colecao.criadoEm);
  corpo.append(criar('p', criada ? `${qtd} · Criada em ${criada}` : qtd, 'meta'));

  if (colecao.descricao) corpo.append(criar('p', colecao.descricao));

  const acoes = criar('div', '', 'acoes-card');
  const botaoAbrir = criar('button', 'Ver detalhes');
  botaoAbrir.type = 'button';
  botaoAbrir.onclick = () => abrirDetalheColecao(colecao.id);

  const botaoEditar = criar('button', 'Editar', 'botao-secundario');
  botaoEditar.type = 'button';
  botaoEditar.onclick = () => abrirModalColecao(colecao);

  const botaoExcluir = criar('button', 'Excluir', 'botao-perigo');
  botaoExcluir.type = 'button';
  botaoExcluir.onclick = () => excluirColecao(colecao.id);

  acoes.append(botaoAbrir, botaoEditar, botaoExcluir);
  corpo.append(acoes);
  card.append(corpo);
  return card;
}

function renderizarExplorar() {
  destaquesEl.replaceChildren(...estado.destaques.map(criarCardExplorar));
  descobertasEl.replaceChildren(...estado.descobertas.map(criarCardExplorar));
}

function renderizarBiblioteca() {
  bibliotecaVaziaEl.hidden = estado.biblioteca.length > 0;
  listaBibliotecaEl.replaceChildren(...estado.biblioteca.map(criarCardBiblioteca));
}

function renderizarColecoes() {
  atualizarContadorColecoes();
  colecoesVaziaEl.hidden = estado.colecoes.length > 0;
  listaColecoesEl.replaceChildren(...estado.colecoes.map(criarCardColecao));
}

function renderizarDetalheColecao() {
  const col = estado.colecaoAberta;
  if (!col) {
    colecaoDetalheEl.hidden = true;
    colecoesListagemEl.hidden = false;
    return;
  }
  colecoesListagemEl.hidden = true;
  colecaoDetalheEl.hidden = false;
  colecaoDetalheNomeEl.textContent = col.nome;
  colecaoDetalheDescEl.textContent = col.descricao || 'Sem descrição.';

  const idsNaColecao = new Set(col.imagens.map((img) => img.id));
  const disponiveis = estado.biblioteca.filter((img) => !idsNaColecao.has(img.id));

  selectImagemColecaoEl.replaceChildren();
  if (disponiveis.length === 0) {
    const opt = criar('option', estado.biblioteca.length === 0
      ? 'Nenhuma imagem salva na biblioteca'
      : 'Todas as imagens da biblioteca já estão nesta coleção');
    opt.value = '';
    selectImagemColecaoEl.append(opt);
    selectImagemColecaoEl.disabled = true;
  } else {
    selectImagemColecaoEl.disabled = false;
    disponiveis.forEach((img) => {
      const opt = criar('option', img.titulo);
      opt.value = String(img.id);
      selectImagemColecaoEl.append(opt);
    });
  }

  colecaoImagensVaziaEl.hidden = col.imagens.length > 0;
  colecaoDetalheImagensEl.replaceChildren(
    ...col.imagens.map((img) => criarCardImagemColecao(img, col.id))
  );
}

async function carregarBiblioteca() {
  try {
    const lista = await api('/api/imagens');
    atualizarIndicesBiblioteca(lista);
    renderizarBiblioteca();
    renderizarExplorar();
    if (estado.colecaoAberta) renderizarDetalheColecao();
  } catch (erro) {
    notificar(erro.message, true);
  }
}

async function carregarColecoes() {
  try {
    estado.colecoes = await api('/api/colecoes');
    renderizarColecoes();
  } catch (erro) {
    notificar(erro.message, true);
  }
}

async function carregarImagensNasa() {
  botaoAtualizar.disabled = true;
  statusEl.textContent = 'Buscando imagens na NASA…';
  try {
    const dados = await api('/api/nasa/imagens');
    if (!Array.isArray(dados.destaques) || !Array.isArray(dados.descobertas)) {
      throw new Error('Resposta inesperada do servidor.');
    }
    estado.destaques = dados.destaques;
    estado.descobertas = dados.descobertas;
    temaEl.textContent = dados.tema ? `Tema: ${dados.tema}` : '';
    statusEl.textContent = '';
    renderizarExplorar();
  } catch (erro) {
    statusEl.textContent = erro.message || 'Não foi possível carregar as imagens.';
  } finally {
    botaoAtualizar.disabled = false;
  }
}

async function salvarNaBiblioteca(imagem) {
  try {
    await api('/api/imagens', { method: 'POST', body: imagem });
    notificar(`"${imagem.titulo}" salva na biblioteca.`);
    await carregarBiblioteca();
  } catch (erro) {
    notificar(erro.message, erro.status !== 409);
    if (erro.status === 409) await carregarBiblioteca();
  }
}

async function removerDaBiblioteca(imagemId) {
  try {
    await api(`/api/imagens/${imagemId}`, { method: 'DELETE' });
    notificar('Imagem removida da biblioteca.');
    await Promise.all([carregarBiblioteca(), carregarColecoes()]);
    if (estado.colecaoAberta) await abrirDetalheColecao(estado.colecaoAberta.id);
  } catch (erro) {
    notificar(erro.message, true);
  }
}

function abrirModalImagem(imagem) {
  estado.editandoImagemId = imagem.id;
  document.getElementById('imagem-titulo').value = imagem.titulo || '';
  document.getElementById('imagem-descricao').value = imagem.descricao || '';
  document.getElementById('imagem-data').value = imagem.data || '';
  document.getElementById('imagem-credito').value = imagem.credito || '';
  document.getElementById('imagem-url').value = imagem.urlOriginal || '';
  document.getElementById('modal-imagem').showModal();
}

function abrirModalColecao(colecao = null) {
  estado.editandoColecaoId = colecao ? colecao.id : null;
  document.getElementById('modal-colecao-titulo').textContent =
    colecao ? 'Editar coleção' : 'Nova coleção';
  document.getElementById('colecao-nome').value = colecao ? colecao.nome : '';
  document.getElementById('colecao-descricao').value = colecao ? colecao.descricao : '';
  document.getElementById('modal-colecao').showModal();
}

async function abrirDetalheColecao(colecaoId) {
  try {
    estado.colecaoAberta = await api(`/api/colecoes/${colecaoId}`);
    renderizarDetalheColecao();
  } catch (erro) {
    notificar(erro.message, true);
  }
}

async function excluirColecao(colecaoId) {
  try {
    await api(`/api/colecoes/${colecaoId}`, { method: 'DELETE' });
    if (estado.colecaoAberta && estado.colecaoAberta.id === colecaoId) {
      estado.colecaoAberta = null;
      renderizarDetalheColecao();
    }
    notificar('Coleção excluída com sucesso.');
    await carregarColecoes();
  } catch (erro) {
    notificar(erro.message, true);
  }
}

function abrirModalVincular(imagem) {
  if (estado.colecoes.length === 0) {
    alternarAba('colecoes');
    notificar('Crie uma coleção primeiro para adicionar imagens.');
    abrirModalColecao();
    return;
  }
  estado.imagemParaVincular = imagem;
  document.getElementById('vincular-imagem-titulo').textContent = `Imagem: ${imagem.titulo}`;
  const select = document.getElementById('vincular-colecao-select');
  select.replaceChildren(...estado.colecoes.map((col) => {
    const opt = criar('option', col.nome);
    opt.value = String(col.id);
    return opt;
  }));
  document.getElementById('modal-vincular').showModal();
}

async function removerImagemDeColecao(colecaoId, imagemId) {
  try {
    await api(`/api/colecoes/${colecaoId}/imagens/${imagemId}`, { method: 'DELETE' });
    notificar('Imagem removida da coleção (mantida na biblioteca).');
    await Promise.all([abrirDetalheColecao(colecaoId), carregarColecoes()]);
  } catch (erro) {
    notificar(erro.message, true);
  }
}

// Eventos de navegação e modais
document.querySelectorAll('.aba').forEach((btn) => {
  btn.addEventListener('click', () => {
    if (btn.dataset.aba === 'colecoes') {
      estado.colecaoAberta = null;
      renderizarDetalheColecao();
    }
    alternarAba(btn.dataset.aba);
  });
});

botaoAtualizar.addEventListener('click', carregarImagensNasa);
document.getElementById('botao-nova-colecao').addEventListener('click', () => abrirModalColecao());
document.getElementById('cancelar-colecao').addEventListener('click', () => {
  document.getElementById('modal-colecao').close();
});
document.getElementById('cancelar-imagem').addEventListener('click', () => {
  document.getElementById('modal-imagem').close();
});
document.getElementById('cancelar-vincular').addEventListener('click', () => {
  document.getElementById('modal-vincular').close();
});

document.getElementById('voltar-colecoes').addEventListener('click', () => {
  estado.colecaoAberta = null;
  renderizarDetalheColecao();
});

document.getElementById('editar-colecao-aberta').addEventListener('click', () => {
  if (estado.colecaoAberta) abrirModalColecao(estado.colecaoAberta);
});

document.getElementById('excluir-colecao-aberta').addEventListener('click', () => {
  if (estado.colecaoAberta) excluirColecao(estado.colecaoAberta.id);
});

document.getElementById('form-imagem').addEventListener('submit', async (evento) => {
  evento.preventDefault();
  if (!estado.editandoImagemId) return;
  const corpo = {
    titulo: document.getElementById('imagem-titulo').value,
    descricao: document.getElementById('imagem-descricao').value,
    data: document.getElementById('imagem-data').value,
    credito: document.getElementById('imagem-credito').value,
    urlOriginal: document.getElementById('imagem-url').value
  };
  try {
    const atualizada = await api(`/api/imagens/${estado.editandoImagemId}`, {
      method: 'PUT',
      body: corpo
    });
    document.getElementById('modal-imagem').close();
    notificar('Imagem atualizada com sucesso.');
    await carregarBiblioteca();
    if (estado.colecaoAberta) {
      await abrirDetalheColecao(estado.colecaoAberta.id);
    }
    if (document.getElementById('detalhes').open) {
      abrirDetalhes(atualizada);
    }
  } catch (erro) {
    notificar(erro.message, true);
  }
});

document.getElementById('form-colecao').addEventListener('submit', async (evento) => {
  evento.preventDefault();
  const nome = document.getElementById('colecao-nome').value;
  const descricao = document.getElementById('colecao-descricao').value;
  try {
    if (estado.editandoColecaoId) {
      await api(`/api/colecoes/${estado.editandoColecaoId}`, {
        method: 'PUT',
        body: { nome, descricao }
      });
      notificar('Coleção atualizada com sucesso.');
      if (estado.colecaoAberta && estado.colecaoAberta.id === estado.editandoColecaoId) {
        await abrirDetalheColecao(estado.editandoColecaoId);
      }
    } else {
      await api('/api/colecoes', { method: 'POST', body: { nome, descricao } });
      notificar('Coleção criada com sucesso.');
    }
    document.getElementById('modal-colecao').close();
    await carregarColecoes();
  } catch (erro) {
    notificar(erro.message, true);
  }
});

document.getElementById('form-adicionar-na-colecao').addEventListener('submit', async (evento) => {
  evento.preventDefault();
  const col = estado.colecaoAberta;
  const imagemId = Number(selectImagemColecaoEl.value);
  if (!col || !imagemId) return;
  try {
    await api(`/api/colecoes/${col.id}/imagens`, { method: 'POST', body: { imagemId } });
    notificar('Imagem adicionada à coleção.');
    await Promise.all([abrirDetalheColecao(col.id), carregarColecoes()]);
  } catch (erro) {
    notificar(erro.message, true);
  }
});

document.getElementById('form-vincular').addEventListener('submit', async (evento) => {
  evento.preventDefault();
  const imagem = estado.imagemParaVincular;
  const colecaoId = Number(document.getElementById('vincular-colecao-select').value);
  if (!imagem || !colecaoId) return;
  try {
    await api(`/api/colecoes/${colecaoId}/imagens`, {
      method: 'POST',
      body: { imagemId: imagem.id }
    });
    document.getElementById('modal-vincular').close();
    notificar('Imagem adicionada à coleção.');
    await carregarColecoes();
    if (estado.colecaoAberta && estado.colecaoAberta.id === colecaoId) {
      await abrirDetalheColecao(colecaoId);
    }
  } catch (erro) {
    notificar(erro.message, true);
  }
});

// Inicialização
Promise.all([carregarBiblioteca(), carregarColecoes(), carregarImagensNasa()]);
