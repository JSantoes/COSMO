const { Router } = require('express');
const controller = require('../controllers/colecaoController');

const router = Router();

router.get('/', controller.listar);
router.get('/:id', controller.detalhar);
router.post('/', controller.criar);
router.put('/:id', controller.atualizar);
router.delete('/:id', controller.excluir);
router.post('/:id/imagens', controller.adicionarImagem);
router.delete('/:id/imagens/:imagemId', controller.removerImagem);

module.exports = router;
