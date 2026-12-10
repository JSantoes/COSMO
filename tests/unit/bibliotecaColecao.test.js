const { normalizarDadosImagem } = require('../../src/services/bibliotecaService');
const { validarDadosColecao } = require('../../src/services/colecaoService');
const { validarIdPositivo } = require('../../src/utils/erros');

describe('Validação e normalização da biblioteca e coleções', () => {
  test('normaliza metadados de imagem APOD e NASA Image Library', () => {
    const apod = normalizarDadosImagem({
      nasaId: 'apod-2026-12-07',
      titulo: '  Deep Andromeda  ',
      descricao: 'Galáxia M31',
      data: '2026-12-07',
      origem: 'destaque',
      urlOriginal: 'https://apod.nasa.gov/apod/image/M31_hd.jpg',
      urlMiniatura: 'https://apod.nasa.gov/apod/image/M31.jpg',
      credito: 'Jane Doe'
    });

    expect(apod).toMatchObject({
      nasaId: 'apod-2026-12-07',
      titulo: 'Deep Andromeda',
      dataReferencia: '2026-12-07',
      origem: 'APOD'
    });

    const descoberta = normalizarDadosImagem({
      nasaId: 'PIA14417',
      titulo: 'Dumbbell Nebula',
      origem: 'descoberta',
      urlOriginal: 'https://images-assets.nasa.gov/image/PIA14417/orig.jpg'
    });

    expect(descoberta.origem).toBe('NASA Image Library');
    expect(descoberta.urlMiniatura).toBe(descoberta.urlOriginal);
    expect(descoberta.dataReferencia).toBeNull();
  });

  test('gera identificador determinístico pela URL quando nasaId não é informado', () => {
    const img1 = normalizarDadosImagem({
      titulo: 'Nebulosa sem ID',
      urlOriginal: 'https://images-assets.nasa.gov/image/sem-id.jpg'
    });
    const img2 = normalizarDadosImagem({
      titulo: 'Nebulosa sem ID 2',
      urlOriginal: 'https://images-assets.nasa.gov/image/sem-id.jpg'
    });
    expect(img1.nasaId).toMatch(/^url:[0-9a-f]{32}$/);
    expect(img1.nasaId).toBe(img2.nasaId);
  });

  test('rejeita imagem sem título válido ou sem URL HTTP(S)', () => {
    expect(() => normalizarDadosImagem({ titulo: '   ', urlOriginal: 'https://x.com/a.jpg' }))
      .toThrow('O título da imagem é obrigatório.');
    expect(() => normalizarDadosImagem({ titulo: 'A'.repeat(256), urlOriginal: 'https://x.com/a.jpg' }))
      .toThrow('O título deve ter no máximo 255 caracteres.');
    expect(() => normalizarDadosImagem({ titulo: 'Válido', urlOriginal: 'ftp://invalido' }))
      .toThrow('A URL da imagem é obrigatória e deve ser válida.');
  });

  test('valida nome e descrição de coleção', () => {
    expect(validarDadosColecao({ nome: '  Nebulosas  ', descricao: '   ' }))
      .toEqual({ nome: 'Nebulosas', descricao: null });
    expect(() => validarDadosColecao({ nome: '' }))
      .toThrow('O nome da coleção é obrigatório.');
    expect(() => validarDadosColecao({ nome: 'X'.repeat(101) }))
      .toThrow('O nome da coleção deve ter no máximo 100 caracteres.');
  });

  test('valida identificadores numéricos positivos', () => {
    expect(validarIdPositivo('12')).toBe(12);
    expect(() => validarIdPositivo('0')).toThrow('inválido');
    expect(() => validarIdPositivo('-3')).toThrow('inválido');
    expect(() => validarIdPositivo('abc')).toThrow('inválido');
  });
});
