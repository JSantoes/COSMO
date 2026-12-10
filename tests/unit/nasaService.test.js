const s = require('../../src/services/nasaService');

const baseApod = {
  date: '2026-12-07',
  title: 'Deep Andromeda',
  explanation: '<strong>Explanation:</strong> M31 galaxy.<br><strong>Tomorrow\'s picture:</strong> open space',
  media_type: 'image',
  url: 'https://apod.nasa.gov/apod/image/2612/M31_960.jpg',
  hdurl: 'https://apod.nasa.gov/apod/image/2612/M31_hd.jpg',
  copyright: 'Jane Doe\n'
};

const baseBiblioteca = {
  data: [
    {
      nasa_id: 'PIA14417',
      title: 'Dumbbell Nebula',
      description: 'Infrared light from Messier 27.',
      date_created: '2011-08-10T21:00:09Z',
      media_type: 'image',
      secondary_creator: 'NASA/JPL-Caltech'
    }
  ],
  links: [
    { href: 'https://images-assets.nasa.gov/image/PIA14417/PIA14417~medium.jpg', rel: 'alternate', render: 'image' },
    { href: 'https://images-assets.nasa.gov/image/PIA14417/PIA14417~orig.jpg', rel: 'canonical', render: 'image' }
  ]
};

test('limpa rótulo, links, entidades e rodapé da descrição', () => {
  const html = '<strong>Explanation:</strong> A <a href="x">dust lane</a>&#39;s.<br><br><strong>Tomorrow\'s picture:</strong> open space';
  expect(s.limparDescricao(html)).toBe("A dust lane's.");
});

test('aceita imagem APOD válida e recusa vídeo ou entradas inválidas', () => {
  expect(s.ehImagemApodValida(baseApod)).toBe(true);
  expect(s.ehImagemApodValida({ ...baseApod, hdurl: undefined })).toBe(true);
  expect(s.ehImagemApodValida({ ...baseApod, media_type: 'video' })).toBe(false);
  expect(s.ehImagemApodValida(null)).toBe(false);
  expect(s.ehImagemApodValida({ ...baseApod, url: undefined, hdurl: undefined })).toBe(false);
  expect(s.ehImagemApodValida({ ...baseApod, url: 'https://x/nasa-logo.png', hdurl: undefined })).toBe(false);
});

test('converte item da APOD para o formato do CosmoPick', () => {
  const imagem = s.paraImagemApod(baseApod);
  expect(imagem).toMatchObject({
    nasaId: 'apod-2026-12-07',
    titulo: 'Deep Andromeda',
    descricao: 'M31 galaxy.',
    data: '2026-12-07',
    urlOriginal: baseApod.hdurl,
    urlMiniatura: baseApod.url,
    credito: 'Jane Doe',
    pagina: 'https://apod.nasa.gov/apod/ap261207.html',
    origem: 'destaque'
  });
});

test('valida e converte item da NASA Image and Video Library', () => {
  expect(s.ehItemBibliotecaValido(baseBiblioteca)).toBe(true);
  expect(s.ehItemBibliotecaValido({ ...baseBiblioteca, links: [] })).toBe(false);
  expect(s.ehItemBibliotecaValido({
    ...baseBiblioteca,
    data: [{ ...baseBiblioteca.data[0], media_type: 'video' }]
  })).toBe(false);

  const imagem = s.paraImagemBiblioteca(baseBiblioteca);
  expect(imagem).toMatchObject({
    nasaId: 'PIA14417',
    titulo: 'Dumbbell Nebula',
    data: '2011-08-10',
    urlOriginal: 'https://images-assets.nasa.gov/image/PIA14417/PIA14417~orig.jpg',
    urlMiniatura: 'https://images-assets.nasa.gov/image/PIA14417/PIA14417~medium.jpg',
    credito: 'NASA/JPL-Caltech',
    origem: 'descoberta'
  });
});

test('sorteia apenas temas da lista astronômica permitida', () => {
  expect(s.TEMAS_NASA.length).toBeGreaterThanOrEqual(12);
  expect(s.sortearTema(s.TEMAS_NASA, () => 0)).toEqual(s.TEMAS_NASA[0]);
  expect(s.sortearTema(s.TEMAS_NASA, () => 0.9999)).toEqual(s.TEMAS_NASA[s.TEMAS_NASA.length - 1]);
});
