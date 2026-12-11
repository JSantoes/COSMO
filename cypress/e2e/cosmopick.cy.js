const SVG_PLACEHOLDER =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"><rect width="100%" height="100%" fill="#101c33"/><circle cx="400" cy="300" r="120" fill="#f2b866"/></svg>'
  );

const PAYLOAD_NASA_CONTROLADO = {
  tema: 'Nebulosas',
  destaques: [
    {
      nasaId: 'cypress-e2e-apod-1',
      titulo: '[CYPRESS] Nebulosa de Órion',
      descricao: 'Região de formação estelar registrada em alta definição.',
      data: '2026-12-01',
      urlOriginal: 'https://apod.nasa.gov/apod/image/cypress_orion_hd.jpg',
      urlMiniatura: SVG_PLACEHOLDER,
      credito: 'NASA / Hubble',
      textoAlternativo: 'Nebulosa de Órion',
      pagina: 'https://apod.nasa.gov/apod/ap261201.html',
      origem: 'destaque'
    },
    {
      nasaId: 'cypress-e2e-apod-2',
      titulo: '[CYPRESS] Galáxia de Andrômeda',
      descricao: 'Galáxia espiral M31 vizinha da Via Láctea.',
      data: '2026-12-02',
      urlOriginal: 'https://apod.nasa.gov/apod/image/cypress_andromeda_hd.jpg',
      urlMiniatura: SVG_PLACEHOLDER,
      credito: 'NASA / ESA',
      textoAlternativo: 'Galáxia de Andrômeda',
      pagina: 'https://apod.nasa.gov/apod/ap261202.html',
      origem: 'destaque'
    }
  ],
  descobertas: [
    {
      nasaId: 'cypress-e2e-lib-1',
      titulo: '[CYPRESS] Pilares da Criação',
      descricao: 'Colunas de gás e poeira interestelar na Nebulosa da Águia.',
      data: '2024-10-15',
      urlOriginal: 'https://images-assets.nasa.gov/image/cypress1/orig.jpg',
      urlMiniatura: SVG_PLACEHOLDER,
      credito: 'NASA / JWST',
      textoAlternativo: 'Pilares da Criação',
      pagina: 'https://images.nasa.gov/details/cypress-e2e-lib-1',
      origem: 'descoberta'
    },
    {
      nasaId: 'cypress-e2e-lib-2',
      titulo: '[CYPRESS] Nebulosa do Anel',
      descricao: 'Nebulosa planetária M57 na constelação de Lira.',
      data: '2024-08-20',
      urlOriginal: 'https://images-assets.nasa.gov/image/cypress2/orig.jpg',
      urlMiniatura: SVG_PLACEHOLDER,
      credito: 'NASA / JPL',
      textoAlternativo: 'Nebulosa do Anel',
      pagina: 'https://images.nasa.gov/details/cypress-e2e-lib-2',
      origem: 'descoberta'
    },
    {
      nasaId: 'cypress-e2e-lib-3',
      titulo: '[CYPRESS] Nebulosa de Carina',
      descricao: 'Berçário estelar observado no infravermelho.',
      data: '2024-06-10',
      urlOriginal: 'https://images-assets.nasa.gov/image/cypress3/orig.jpg',
      urlMiniatura: SVG_PLACEHOLDER,
      credito: 'NASA / STScI',
      textoAlternativo: 'Nebulosa de Carina',
      pagina: 'https://images.nasa.gov/details/cypress-e2e-lib-3',
      origem: 'descoberta'
    }
  ]
};

function limparDadosCypress() {
  cy.request('GET', '/api/colecoes').then((res) => {
    const colecoesTeste = res.body.filter((col) => col.nome.startsWith('[CYPRESS]'));
    colecoesTeste.forEach((col) => {
      cy.request('DELETE', `/api/colecoes/${col.id}`);
    });
  });

  cy.request('GET', '/api/imagens').then((res) => {
    const imagensTeste = res.body.filter(
      (img) => String(img.nasaId).startsWith('cypress-e2e-') || img.titulo.startsWith('[CYPRESS]')
    );
    imagensTeste.forEach((img) => {
      cy.request('DELETE', `/api/imagens/${img.id}`);
    });
  });
}

describe('CosmoPick — Testes de Sistema (E2E)', () => {
  beforeEach(() => {
    limparDadosCypress();
    cy.intercept('GET', '/api/nasa/imagens', {
      statusCode: 200,
      body: PAYLOAD_NASA_CONTROLADO
    }).as('buscarNasa');
  });

  after(() => {
    limparDadosCypress();
  });

  it('E2E-01: exibe 2 destaques do dia e 3 descobertas temáticas e abre o modal de detalhes', () => {
    cy.visit('/');
    cy.wait('@buscarNasa');

    cy.contains('h2', 'Destaques do dia').should('be.visible');
    cy.get('#destaques .card').should('have.length', 2);

    cy.contains('h2', 'Descobertas').should('be.visible');
    cy.get('#tema-descobertas').should('contain.text', 'Tema: Nebulosas');
    cy.get('#descobertas .card').should('have.length', 3);

    cy.contains('#destaques .card', '[CYPRESS] Nebulosa de Órion')
      .contains('button', 'Ver detalhes')
      .click();

    cy.get('dialog#detalhes').should('have.attr', 'open');
    cy.get('#detalhe-titulo').should('have.text', '[CYPRESS] Nebulosa de Órion');
    cy.get('#detalhe-info').should('contain.text', 'NASA / Hubble');
    cy.get('#detalhe-descricao').should(
      'contain.text',
      'Região de formação estelar registrada em alta definição.'
    );

    cy.get('dialog#detalhes').contains('button', 'Fechar').click();
    cy.get('dialog#detalhes').should('not.have.attr', 'open');
  });

  it('E2E-02: salva imagem na biblioteca, exibe indicação visual de salva e lista na aba Biblioteca', () => {
    cy.visit('/');
    cy.wait('@buscarNasa');

    cy.contains('#destaques .card', '[CYPRESS] Nebulosa de Órion')
      .contains('button', 'Salvar na biblioteca')
      .click();

    cy.get('#notificacao').should('be.visible').and('contain.text', 'salva na biblioteca');

    cy.contains('#destaques .card', '[CYPRESS] Nebulosa de Órion').within(() => {
      cy.contains('.selo-salva', 'Salva na biblioteca').should('be.visible');
      cy.contains('button', 'Remover da biblioteca').should('be.visible');
    });

    cy.get('#aba-biblioteca').click();
    cy.get('#visao-biblioteca').should('be.visible');
    cy.contains('#lista-biblioteca .card', '[CYPRESS] Nebulosa de Órion').should('be.visible');
  });

  it('E2E-03: cria e edita uma coleção pessoal pela interface', () => {
    cy.visit('/');
    cy.wait('@buscarNasa');

    cy.get('#aba-colecoes').click();
    cy.get('#botao-nova-colecao').click();

    cy.get('dialog#modal-colecao').should('have.attr', 'open');
    cy.get('#colecao-nome').clear().type('[CYPRESS] Nebulosas Favoritas');
    cy.get('#colecao-descricao').clear().type('Registros de formação estelar');
    cy.get('#form-colecao').submit();

    cy.contains('#lista-colecoes .card', '[CYPRESS] Nebulosas Favoritas').within(() => {
      cy.contains('0 imagens').should('be.visible');
      cy.contains('Registros de formação estelar').should('be.visible');
      cy.contains('button', 'Editar').click();
    });

    cy.get('dialog#modal-colecao').should('have.attr', 'open');
    cy.get('#colecao-nome').clear().type('[CYPRESS] Nebulosas do Hubble');
    cy.get('#colecao-descricao').clear().type('Descrição editada via Cypress');
    cy.get('#form-colecao').submit();

    cy.contains('#lista-colecoes .card', '[CYPRESS] Nebulosas do Hubble')
      .should('be.visible')
      .and('contain.text', 'Descrição editada via Cypress');
  });

  it('E2E-04: associa imagem salva a uma coleção e remove da coleção sem excluí-la da biblioteca', () => {
    cy.visit('/');
    cy.wait('@buscarNasa');

    // 1. Salva uma imagem de descoberta na biblioteca
    cy.contains('#descobertas .card', '[CYPRESS] Pilares da Criação')
      .contains('button', 'Salvar na biblioteca')
      .click();
    cy.contains('#descobertas .card', '[CYPRESS] Pilares da Criação')
      .contains('.selo-salva', 'Salva na biblioteca')
      .should('be.visible');

    // 2. Cria uma coleção
    cy.get('#aba-colecoes').click();
    cy.get('#botao-nova-colecao').click();
    cy.get('#colecao-nome').clear().type('[CYPRESS] Galeria JWST');
    cy.get('#colecao-descricao').clear().type('Imagens do James Webb');
    cy.get('#form-colecao').submit();
    cy.contains('#lista-colecoes .card', '[CYPRESS] Galeria JWST').should('be.visible');

    // 3. Na Biblioteca, vincula a imagem à coleção criada
    cy.get('#aba-biblioteca').click();
    cy.contains('#lista-biblioteca .card', '[CYPRESS] Pilares da Criação')
      .contains('button', 'Adicionar à coleção')
      .click();

    cy.get('dialog#modal-vincular').should('have.attr', 'open');
    cy.get('#vincular-colecao-select').select('[CYPRESS] Galeria JWST');
    cy.get('#form-vincular').submit();
    cy.get('#notificacao').should('contain.text', 'Imagem adicionada à coleção');

    // 4. Abre os detalhes da coleção e confirma a presença da imagem
    cy.get('#aba-colecoes').click();
    cy.contains('#lista-colecoes .card', '[CYPRESS] Galeria JWST').within(() => {
      cy.contains('1 imagem').should('be.visible');
      cy.contains('button', 'Ver detalhes').click();
    });

    cy.get('#colecao-detalhe').should('be.visible');
    cy.contains('#colecao-detalhe-imagens .card', '[CYPRESS] Pilares da Criação')
      .should('be.visible')
      .contains('button', 'Remover da coleção')
      .click();

    // 5. Confirma que saiu da coleção, mas permanece salva na Biblioteca
    cy.get('#colecao-imagens-vazia').should('be.visible');
    cy.get('#aba-biblioteca').click();
    cy.contains('#lista-biblioteca .card', '[CYPRESS] Pilares da Criação').should('be.visible');
  });

  it('E2E-05: remove imagem da biblioteca e trata erro de consulta à NASA sem quebrar a página', () => {
    cy.visit('/');
    cy.wait('@buscarNasa');

    // Salva e depois exclui pela aba Biblioteca
    cy.contains('#destaques .card', '[CYPRESS] Galáxia de Andrômeda')
      .contains('button', 'Salvar na biblioteca')
      .click();
    cy.contains('#destaques .card', '[CYPRESS] Galáxia de Andrômeda')
      .contains('.selo-salva', 'Salva na biblioteca')
      .should('be.visible');

    cy.get('#aba-biblioteca').click();
    cy.contains('#lista-biblioteca .card', '[CYPRESS] Galáxia de Andrômeda')
      .contains('button', 'Excluir')
      .click();

    cy.contains('#lista-biblioteca .card', '[CYPRESS] Galáxia de Andrômeda').should('not.exist');

    // Volta para Explorar e simula indisponibilidade da API da NASA ao atualizar
    cy.contains('button.aba', 'Explorar').click();
    cy.contains('#destaques .card', '[CYPRESS] Galáxia de Andrômeda')
      .contains('button', 'Salvar na biblioteca')
      .should('be.visible');

    cy.intercept('GET', '/api/nasa/imagens', {
      statusCode: 502,
      body: { erro: 'Não foi possível consultar a NASA. Tente novamente.' }
    }).as('falhaNasa');

    cy.get('#atualizar').click();
    cy.wait('@falhaNasa');
    cy.get('#status').should('contain.text', 'Não foi possível consultar a NASA. Tente novamente.');
    cy.get('header h1').should('have.text', 'CosmoPick');
  });

  it('E2E-06: edita uma imagem salva, confirma a atualização na interface e verifica a persistência após recarregar a página', () => {
    cy.visit('/');
    cy.wait('@buscarNasa');

    // 1. Salva a imagem na biblioteca (fluxo real com backend Express + PostgreSQL)
    cy.contains('#destaques .card', '[CYPRESS] Nebulosa de Órion')
      .contains('button', 'Salvar na biblioteca')
      .click();
    cy.get('#notificacao').should('be.visible').and('contain.text', 'salva na biblioteca');

    // 2. Acessa a Biblioteca e abre o modal de edição da imagem salva
    cy.get('#aba-biblioteca').click();
    cy.contains('#lista-biblioteca .card', '[CYPRESS] Nebulosa de Órion')
      .should('be.visible')
      .contains('button', 'Editar')
      .click();

    cy.get('dialog#modal-imagem').should('have.attr', 'open');
    cy.get('#imagem-titulo').should('have.value', '[CYPRESS] Nebulosa de Órion');

    // 3. Altera os metadados autorizados e envia o PUT real para a API
    cy.get('#imagem-titulo').clear().type('[CYPRESS] Nebulosa de Órion Editada');
    cy.get('#imagem-descricao').clear().type('Descrição atualizada e persistida no PostgreSQL.');
    cy.get('#imagem-data').clear().type('2026-12-10');
    cy.get('#imagem-credito').clear().type('NASA / Hubble / Revisado');
    cy.get('#form-imagem').submit();

    // 4. Confirma atualização imediata na interface
    cy.get('dialog#modal-imagem').should('not.have.attr', 'open');
    cy.get('#notificacao').should('be.visible').and('contain.text', 'Imagem atualizada com sucesso');
    cy.contains('#lista-biblioteca .card', '[CYPRESS] Nebulosa de Órion Editada')
      .should('be.visible')
      .and('contain.text', 'NASA / Hubble / Revisado');

    // 5. Recarrega a página e confirma que os dados vieram persistidos do PostgreSQL
    cy.reload();
    cy.wait('@buscarNasa');
    cy.get('#aba-biblioteca').click();

    cy.contains('#lista-biblioteca .card', '[CYPRESS] Nebulosa de Órion Editada')
      .should('be.visible')
      .contains('button', 'Ver detalhes')
      .click();

    cy.get('dialog#detalhes').should('have.attr', 'open');
    cy.get('#detalhe-titulo').should('have.text', '[CYPRESS] Nebulosa de Órion Editada');
    cy.get('#detalhe-info').should('contain.text', 'NASA / Hubble / Revisado');
    cy.get('#detalhe-descricao').should('have.text', 'Descrição atualizada e persistida no PostgreSQL.');
  });
});
