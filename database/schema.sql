CREATE TABLE IF NOT EXISTS imagens (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nasa_id VARCHAR(150) NOT NULL UNIQUE,
  titulo VARCHAR(255) NOT NULL CHECK (btrim(titulo) <> ''),
  descricao TEXT,
  data_referencia DATE,
  origem VARCHAR(50) NOT NULL DEFAULT 'NASA',
  url_original TEXT NOT NULL CHECK (btrim(url_original) <> ''),
  url_miniatura TEXT,
  credito TEXT,
  caminho_local TEXT UNIQUE,
  favorito BOOLEAN NOT NULL DEFAULT false,
  destaque BOOLEAN NOT NULL DEFAULT false,
  salvo_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE imagens ALTER COLUMN nasa_id TYPE VARCHAR(150);
ALTER TABLE imagens ALTER COLUMN data_referencia DROP NOT NULL;
ALTER TABLE imagens ADD COLUMN IF NOT EXISTS origem VARCHAR(50) NOT NULL DEFAULT 'NASA';
ALTER TABLE imagens ADD COLUMN IF NOT EXISTS url_miniatura TEXT;
ALTER TABLE imagens ADD COLUMN IF NOT EXISTS credito TEXT;

CREATE TABLE IF NOT EXISTS colecoes (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nome VARCHAR(100) NOT NULL CHECK (btrim(nome) <> ''),
  descricao TEXT,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS colecao_imagens (
  colecao_id INTEGER NOT NULL REFERENCES colecoes(id) ON DELETE CASCADE,
  imagem_id INTEGER NOT NULL REFERENCES imagens(id) ON DELETE CASCADE,
  PRIMARY KEY (colecao_id, imagem_id)
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_colecoes_nome ON colecoes (lower(btrim(nome)));
CREATE UNIQUE INDEX IF NOT EXISTS uq_imagens_destaque ON imagens (destaque) WHERE destaque;
