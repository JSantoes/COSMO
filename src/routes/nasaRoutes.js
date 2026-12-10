const { Router } = require('express');
const { listarImagens } = require('../controllers/nasaController');

const router = Router();
router.get('/imagens', listarImagens);

module.exports = router;
