const {
  normalizarDadosImagem,
  prepararAtualizacaoImagem,
  atualizarImagem
} = require('../../src/services/bibliotecaService');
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

  test('prepara atualização de imagem com dados válidos', () => {
    const imagemAtual = {
      id: 7,
      nasaId: 'PIA14417',
      titulo: 'Título Original',
      descricao: 'Descrição antiga',
      data: '2024-01-10',
      origem: 'NASA Image Library',
      urlOriginal: 'https://images-assets.nasa.gov/image/PIA14417/orig.jpg',
      urlMiniatura: 'https://images-assets.nasa.gov/image/PIA14417/medium.jpg',
      credito: 'NASA/JPL',
      destaque: false,
      salvoEm: '2026-12-10T00:00:00.000Z'
    };

    const atualizada = prepararAtualizacaoImagem(
      {
        titulo: '  Nebulosa do Haltere Atualizada  ',
        descricao: '  Nova descrição revisada  ',
        data: '2024-05-20',
        credito: '  NASA / JPL-Caltech  ',
        urlOriginal: 'https://images-assets.nasa.gov/image/PIA14417/novo_orig.jpg'
      },
      imagemAtual
    );

    expect(atualizada).toMatchObject({
      id: 7,
      nasaId: 'PIA14417',
      titulo: 'Nebulosa do Haltere Atualizada',
      descricao: 'Nova descrição revisada',
      dataReferencia: '2024-05-20',
      credito: 'NASA / JPL-Caltech',
      urlOriginal: 'https://images-assets.nasa.gov/image/PIA14417/novo_orig.jpg',
      urlMiniatura: 'https://images-assets.nasa.gov/image/PIA14417/medium.jpg',
      origem: 'NASA Image Library'
    });
  });

  test('rejeita atualização de imagem com dados inválidos', () => {
    const imagemAtual = {
      id: 7,
      nasaId: 'PIA14417',
      titulo: 'Título Original',
      descricao: 'Descrição',
      data: '2024-01-10',
      origem: 'APOD',
      urlOriginal: 'https://apod.nasa.gov/apod/image/a.jpg',
      urlMiniatura: 'https://apod.nasa.gov/apod/image/a.jpg',
      credito: 'NASA',
      destaque: false,
      salvoEm: '2026-12-10T00:00:00.000Z'
    };

    expect(() => prepararAtualizacaoImagem(null, imagemAtual))
      .toThrow('Dados de atualização inválidos.');
    expect(() => prepararAtualizacaoImagem({ titulo: '   ' }, imagemAtual))
      .toThrow('O título da imagem é obrigatório.');
    expect(() => prepararAtualizacaoImagem({ titulo: 'T'.repeat(256) }, imagemAtual))
      .toThrow('O título deve ter no máximo 255 caracteres.');
    expect(() => prepararAtualizacaoImagem({ titulo: 'Ok', urlOriginal: 'ftp://invalida' }, imagemAtual))
      .toThrow('A URL da imagem é obrigatória e deve ser válida.');
    expect(() => prepararAtualizacaoImagem({ titulo: 'Ok', urlMiniatura: 'invalida' }, imagemAtual))
      .toThrow('A URL da miniatura deve ser válida.');
    expect(() => prepararAtualizacaoImagem({ titulo: 'Ok', data: '10/12/2026' }, imagemAtual))
      .toThrow('A data de publicação deve estar no formato AAAA-MM-DD.');
    expect(() => prepararAtualizacaoImagem({ titulo: 'Ok', data: '2026-02-30' }, imagemAtual))
      .toThrow('A data de publicação informada é inválida.');
  });

  test('rejeita identificador inválido ao tentar atualizar imagem', async () => {
    await expect(atualizarImagem('0', { titulo: 'Novo' })).rejects.toThrow('ID da imagem inválido.');
    await expect(atualizarImagem('-5', { titulo: 'Novo' })).rejects.toThrow('ID da imagem inválido.');
    await expect(atualizarImagem('invalido', { titulo: 'Novo' })).rejects.toThrow('ID da imagem inválido.');
  });

  test('preserva identificadores e campos internos que não podem ser alterados no UPDATE', () => {
    const imagemAtual = {
      id: 42,
      nasaId: 'apod-2026-12-01',
      titulo: 'Original',
      descricao: 'Texto',
      data: '2026-12-01',
      origem: 'APOD',
      urlOriginal: 'https://apod.nasa.gov/apod/image/orig.jpg',
      urlMiniatura: 'https://apod.nasa.gov/apod/image/orig.jpg',
      credito: 'NASA',
      destaque: false,
      salvoEm: '2026-12-10T12:00:00.000Z'
    };

    const resultado = prepararAtualizacaoImagem(
      {
        id: 9999,
        nasaId: 'nasa-id-adulterado',
        nasa_id: 'outro-id-adulterado',
        salvoEm: '1999-01-01T00:00:00.000Z',
        destaque: true,
        caminho_local: '/tmp/hack.jpg',
        titulo: 'Título Editado'
      },
      imagemAtual
    );

    expect(resultado.id).toBe(42);
    expect(resultado.nasaId).toBe('apod-2026-12-01');
    expect(resultado.salvoEm).toBe('2026-12-10T12:00:00.000Z');
    expect(resultado.destaque).toBe(false);
    expect(resultado.caminho_local).toBeUndefined();
    expect(resultado.titulo).toBe('Título Editado');
  });
});
