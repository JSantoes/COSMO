const request = require('supertest');
const app = require('../../src/app');

test('GET /api/health responde 200 com status ok', async () => {
  const resposta = await request(app).get('/api/health');
  expect(resposta.status).toBe(200);
  expect(resposta.body).toEqual({ status: 'ok' });
});
