const request = require('supertest');
const app = require('../src/app');
const TEMAS_NASA = require('../src/config/temasNasa');

const itemApod = (dia, tipo = 'image', titulo = `APOD ${dia}`) => ({
  date: `2026-12-${String(dia).padStart(2, '0')}`,
  title: titulo,
  explanation: `Descrição APOD ${dia}`,
  media_type: tipo,
  url: `https://apod.nasa.gov/apod/image/apod_${dia}.jpg`,
  hdurl: `https://apod.nasa.gov/apod/image/apod_${dia}_hd.jpg`,
  copyright: `Autor ${dia}`
});

const itemBiblioteca = (
  id,
  titulo = `Descoberta ${id}`,
  url = `https://images-assets.nasa.gov/image/${id}/${id}~orig.jpg`
) => ({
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

const ok = (dados) => ({ ok: true, status: 200, json: async () => dados });

beforeEach(() => {
  jest.spyOn(global, 'fetch');
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  jest.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => jest.restoreAllMocks());

describe('DEMO — Mock controlado de global.fetch (API da NASA no CosmoPick)', () => {
  test('1. Simulação de HTTP 429 (Rate Limit DEMO_KEY) -> aciona fallback sem internet', async () => {
    fetch
      .mockResolvedValueOnce({ ok: false, status: 429 })
      .mockResolvedValueOnce(
        ok([
          { ...itemApod(10, 'image', 'Nebulosa de Órion (Reserva)'), post_id: 1001, credit: 'NASA' },
          { ...itemApod(11, 'image', 'Galáxia de Andrômeda (Reserva)'), post_id: 1002, credit: 'ESA' }
        ])
      )
      .mockResolvedValueOnce(
        ok({
          collection: {
            items: [itemBiblioteca('PIA101'), itemBiblioteca('PIA102'), itemBiblioteca('PIA103')]
          }
        })
      );

    const res = await request(app).get('/api/nasa/imagens');

    const chamadasMock = fetch.mock.calls.map(([url], idx) => {
      const host = new URL(String(url)).host;
      const statusSimulado = idx === 0 ? '429 Too Many Requests' : '200 OK';
      return `${idx + 1}ª chamada (${host}) -> Mock: ${statusSimulado}`;
    });

    console.log(
      [
        '[CENÁRIO 1 — HTTP 429 Rate Limit]',
        ...chamadasMock.map((c) => `  • ${c}`),
        `  • Resposta final CosmoPick: HTTP ${res.status} | Destaques: ${res.body.destaques?.length} | Descobertas: ${res.body.descobertas?.length} | Tema: "${res.body.tema}"`
      ].join('\n')
    );

    expect(res.status).toBe(200);
    expect(res.body.destaques).toHaveLength(2);
    expect(res.body.descobertas).toHaveLength(3);
    expect(TEMAS_NASA.map((t) => t.nome)).toContain(res.body.tema);
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  test('2. Simulação de falha crítica / JSON inválido na NASA -> retorna HTTP 502 controlado', async () => {
    fetch
      .mockRejectedValueOnce(new Error('TypeError: fetch failed (ECONNRESET)'))
      .mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => {
          throw new SyntaxError('Unexpected token < in JSON at position 0');
        }
      });

    const res = await request(app).get('/api/nasa/imagens');

    console.log(
      [
        '[CENÁRIO 2 — Falha de Rede + JSON Corrompido]',
        '  • 1ª chamada APOD -> Mock: Rejeição de rede (ECONNRESET)',
        '  • Demais tentativas + Reserva -> Mock: HTML/JSON inválido (SyntaxError)',
        `  • Resposta final CosmoPick: HTTP ${res.status} | Body: ${JSON.stringify(res.body)}`
      ].join('\n')
    );

    expect(res.status).toBe(502);
    expect(res.body).toEqual({
      erro: 'Não foi possível consultar a NASA. Tente novamente.'
    });
  });

  test('3. Modo "Falha ao vivo" (DEMO_FORCAR_ERRO=1 injeta payload corrompido e falha o teste)', async () => {
    const forcarErro = process.env.DEMO_FORCAR_ERRO === '1';

    if (forcarErro) {
      fetch.mockResolvedValue(ok({ payload_corrompido: 'formato inesperado sem array de imagens' }));
    } else {
      fetch
        .mockResolvedValueOnce(ok([itemApod(1), itemApod(2)]))
        .mockResolvedValueOnce(
          ok({
            collection: {
              items: [itemBiblioteca('PIA1'), itemBiblioteca('PIA2'), itemBiblioteca('PIA3')]
            }
          })
        );
    }

    const res = await request(app).get('/api/nasa/imagens');

    console.log(
      [
        `[CENÁRIO 3 — Modo Ao Vivo | DEMO_FORCAR_ERRO=${forcarErro ? '1 (ERRO INJETADO)' : '0 (NORMAL)'}]`,
        `  • Mock injetado: ${forcarErro ? 'JSON fora do contrato da NASA ({ payload_corrompido })' : 'Payloads válidos da APOD e Image Library'}`,
        `  • Resposta recebida da rota /api/nasa/imagens: HTTP ${res.status} | Body: ${forcarErro ? JSON.stringify(res.body) : '2 destaques + 3 descobertas'}`
      ].join('\n')
    );

    expect(res.status).toBe(200);
    expect(res.body.destaques).toHaveLength(2);
    expect(res.body.descobertas).toHaveLength(3);
  });
});
