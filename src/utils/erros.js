class ErroAplicacao extends Error {
  constructor(mensagem, status = 400, detalhes = undefined) {
    super(mensagem);
    this.status = status;
    this.detalhes = detalhes;
  }
}

function validarIdPositivo(valor, nome = 'Identificador') {
  const numero = Number(valor);
  if (!Number.isInteger(numero) || numero <= 0) {
    throw new ErroAplicacao(`${nome} inválido.`, 400);
  }
  return numero;
}

function responderErro(res, erro, mensagemPadrao) {
  if (erro instanceof ErroAplicacao) {
    const corpo = { erro: erro.message };
    if (erro.detalhes !== undefined) Object.assign(corpo, erro.detalhes);
    return res.status(erro.status).json(corpo);
  }
  console.error(erro);
  return res.status(500).json({ erro: mensagemPadrao });
}

module.exports = { ErroAplicacao, validarIdPositivo, responderErro };
