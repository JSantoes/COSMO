const { buscarImagens } = require('../services/nasaService');

async function listarImagens(req, res) {
  try {
    res.json(await buscarImagens());
  } catch (erro) {
    console.error(erro.message);
    res.status(502).json({ erro: 'Não foi possível consultar a NASA. Tente novamente.' });
  }
}

module.exports = { listarImagens };
