const bibliotecaService = require('../services/bibliotecaService');
const { responderErro } = require('../utils/erros');

async function listar(req, res) {
  try {
    res.json(await bibliotecaService.listarImagensSalvas());
  } catch (erro) {
    responderErro(res, erro, 'Não foi possível consultar a biblioteca.');
  }
}

async function detalhar(req, res) {
  try {
    res.json(await bibliotecaService.buscarImagemPorId(req.params.id));
  } catch (erro) {
    responderErro(res, erro, 'Não foi possível consultar a imagem.');
  }
}

async function salvar(req, res) {
  try {
    const imagem = await bibliotecaService.salvarImagem(req.body);
    res.status(201).json(imagem);
  } catch (erro) {
    responderErro(res, erro, 'Não foi possível salvar a imagem na biblioteca.');
  }
}

async function atualizar(req, res) {
  try {
    const imagem = await bibliotecaService.atualizarImagem(req.params.id, req.body);
    res.json(imagem);
  } catch (erro) {
    responderErro(res, erro, 'Não foi possível atualizar a imagem na biblioteca.');
  }
}

async function remover(req, res) {
  try {
    await bibliotecaService.removerImagem(req.params.id);
    res.json({ mensagem: 'Imagem removida da biblioteca.' });
  } catch (erro) {
    responderErro(res, erro, 'Não foi possível remover a imagem da biblioteca.');
  }
}

module.exports = { listar, detalhar, salvar, atualizar, remover };
