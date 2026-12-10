const path = require('path');
const express = require('express');
const healthRoutes = require('./routes/healthRoutes');
const nasaRoutes = require('./routes/nasaRoutes');
const bibliotecaRoutes = require('./routes/bibliotecaRoutes');
const colecaoRoutes = require('./routes/colecaoRoutes');

const app = express();

app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'public')));
app.use('/api/health', healthRoutes);
app.use('/api/nasa', nasaRoutes);
app.use('/api/imagens', bibliotecaRoutes);
app.use('/api/colecoes', colecaoRoutes);

module.exports = app;
