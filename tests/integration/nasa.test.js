const request = require('supertest');
const app = require('../../src/app');
const TEMAS_NASA = require('../../src/config/temasNasa');

const itemApod = (dia, tipo = 'image', titulo = `APOD ${dia}`) => ({
  date: `2026-12-${String(dia).padStart(2, '0')}`,
  title: titulo,
  explanation: `Descrição APOD ${dia}`,
  media_type: tipo,
  url: `https://apod.nasa.gov/apod/image/apod_${dia}.jpg`,
  hdurl: `https://apod.nasa.gov/apod/image/apod_${dia}_hd.jpg`,
  copyright: `Autor ${dia}`
});

const itemBiblioteca = (id, titulo = `Descoberta ${id}`, url = `https://images-assets.nasa.gov/image/${id}/${id}~orig.jpg`) => ({
  data: [
    {
      nasa_id: id,
      title: titulo,
      description: `Descrição ${id}`,
      date_created: '2024-05-01T00:00:00Z',
      media_type: 'image',
      center: 'JPL'
    }
  ],
  links: [
    { href: url, rel: 'canonical', render: 'image' },
    { href: `https://images-assets.nasa.gov/image/${id}/${id}~medium.jpg`, rel: 'alternate', render: 'image' }
  ]
});

const ok = (dados) => ({ ok: true, json: async () => dados });

beforeEach(() => {
  jest.spyOn(global, 'fetch');
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  jest.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

test('retorna 2 destaques APOD (count=2) e 3 descobertas da NASA Image Library', async () => {
  fetch
    .mockResolvedValueOnce(ok([itemApod(1), itemApod(2)]))
    .mockResolvedValueOnce(ok({
      collection: {
        items: [itemBiblioteca('PIA1'), itemBiblioteca('PIA2'), itemBiblioteca('PIA3'), itemBiblioteca('PIA4')]
      }
    }));

  const res = await request(app).get('/api/nasa/imagens');
  expect(res.status).toBe(200);
  expect(res.body.destaques).toHaveLength(2);
  expect(res.body.descobertas).toHaveLength(3);
  expect(TEMAS_NASA.map((t) => t.nome)).toContain(res.body.tema);

  const urlApod = String(fetch.mock.calls[0][0]);
  const urlBiblioteca = String(fetch.mock.calls[1][0]);
  expect(urlApod).toContain('count=2');
  expect(urlBiblioteca).toContain('media_type=image');
});

test('descarta vídeos na APOD e tenta novamente até completar 2 destaques', async () => {
  fetch
    .mockResolvedValueOnce(ok([itemApod(1, 'image'), itemApod(2, 'video')]))
    .mockResolvedValueOnce(ok([itemApod(1, 'image'), itemApod(3, 'image')]))
    .mockResolvedValueOnce(ok({
      collection: {
        items: [itemBiblioteca('PIA1'), itemBiblioteca('PIA2'), itemBiblioteca('PIA3')]
      }
    }));

  const res = await request(app).get('/api/nasa/imagens');
  expect(res.status).toBe(200);
  expect(res.body.destaques.map((i) => i.nasaId)).toEqual(['apod-2026-12-01', 'apod-2026-12-03']);
  expect(res.body.descobertas).toHaveLength(3);
});

test('evita imagens duplicadas entre destaques e descobertas', async () => {
  fetch
    .mockResolvedValueOnce(ok([itemApod(1, 'image', 'Orion Nebula'), itemApod(2, 'image', 'Crab Nebula')]))
    .mockResolvedValueOnce(ok({
      collection: {
        items: [
          itemBiblioteca('PIA1', 'Orion Nebula'),
          itemBiblioteca('PIA2', 'Eagle Nebula'),
          itemBiblioteca('PIA3', 'Ring Nebula'),
          itemBiblioteca('PIA4', 'Helix Nebula')
        ]
      }
    }));

  const res = await request(app).get('/api/nasa/imagens');
  expect(res.status).toBe(200);
  expect(res.body.descobertas).toHaveLength(3);
  expect(res.body.descobertas.map((i) => i.titulo)).not.toContain('Orion Nebula');
});

test('tenta outro tema permitido quando o primeiro retorna poucas imagens', async () => {
  fetch
    .mockResolvedValueOnce(ok([itemApod(1), itemApod(2)]))
    .mockResolvedValueOnce(ok({ collection: { items: [itemBiblioteca('PIA1')] } }))
    .mockResolvedValueOnce(ok({
      collection: {
        items: [itemBiblioteca('PIA2'), itemBiblioteca('PIA3'), itemBiblioteca('PIA4')]
      }
    }));

  const res = await request(app).get('/api/nasa/imagens');
  expect(res.status).toBe(200);
  expect(res.body.descobertas).toHaveLength(3);
  expect(fetch).toHaveBeenCalledTimes(3);
});

test('usa fallback da APOD sem repetir chamadas quando api.nasa.gov responde 429', async () => {
  fetch
    .mockResolvedValueOnce({ ok: false, status: 429 })
    .mockResolvedValueOnce(ok([
      { ...itemApod(10), post_id: 1001, credit: 'NASA' },
      { ...itemApod(11), post_id: 1002, credit: 'ESA' }
    ]))
    .mockResolvedValueOnce(ok({
      collection: {
        items: [itemBiblioteca('PIA1'), itemBiblioteca('PIA2'), itemBiblioteca('PIA3')]
      }
    }));

  const res = await request(app).get('/api/nasa/imagens');
  expect(res.status).toBe(200);
  expect(res.body.destaques).toHaveLength(2);
  expect(res.body.descobertas).toHaveLength(3);
  expect(fetch).toHaveBeenCalledTimes(3);
});

test('responde 502 quando a NASA está inacessível', async () => {
  fetch.mockRejectedValue(new Error('sem rede'));
  const res = await request(app).get('/api/nasa/imagens');
  expect(res.status).toBe(502);
  expect(res.body.erro).toBeDefined();
});
