const colecaoService = require('../services/colecaoService');
const { responderErro } = require('../utils/erros');

async function listar(req, res) {
  try {
    res.json(await colecaoService.listarColecoes());
  } catch (erro) {
    responderErro(res, erro, 'Não foi possível consultar as coleções.');
  }
}

async function detalhar(req, res) {
  try {
    res.json(await colecaoService.buscarColecaoPorId(req.params.id));
  } catch (erro) {
    responderErro(res, erro, 'Não foi possível consultar a coleção.');
  }
}

async function criar(req, res) {
  try {
    const colecao = await colecaoService.criarColecao(req.body);
    res.status(201).json(colecao);
  } catch (erro) {
    responderErro(res, erro, 'Não foi possível criar a coleção.');
  }
}

async function atualizar(req, res) {
  try {
    const colecao = await colecaoService.atualizarColecao(req.params.id, req.body);
    res.json(colecao);
  } catch (erro) {
    responderErro(res, erro, 'Não foi possível atualizar a coleção.');
  }
}

async function excluir(req, res) {
  try {
    await colecaoService.excluirColecao(req.params.id);
    res.json({ mensagem: 'Coleção excluída com sucesso.' });
  } catch (erro) {
    responderErro(res, erro, 'Não foi possível excluir a coleção.');
  }
}

async function adicionarImagem(req, res) {
  try {
    const associacao = await colecaoService.adicionarImagemNaColecao(
      req.params.id,
      req.body?.imagemId
    );
    res.status(201).json(associacao);
  } catch (erro) {
    responderErro(res, erro, 'Não foi possível adicionar a imagem à coleção.');
  }
}

async function removerImagem(req, res) {
  try {
    await colecaoService.removerImagemDaColecao(req.params.id, req.params.imagemId);
    res.json({ mensagem: 'Imagem removida da coleção.' });
  } catch (erro) {
    responderErro(res, erro, 'Não foi possível remover a imagem da coleção.');
  }
}

module.exports = {
  listar,
  detalhar,
  criar,
  atualizar,
  excluir,
  adicionarImagem,
  removerImagem
};
