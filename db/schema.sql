-- ============================================================
--  Currículo Sérgio Gil — esquema SQLite
--  Banco: data/curriculo.db
-- ============================================================
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

-- ---------- Perfil (registro único, id = 1) ----------
CREATE TABLE IF NOT EXISTS perfil (
  id                INTEGER PRIMARY KEY CHECK (id = 1),
  nome              TEXT    NOT NULL,
  cargo             TEXT    NOT NULL DEFAULT '',
  email             TEXT    NOT NULL DEFAULT '',
  telefone_link     TEXT    NOT NULL DEFAULT '',
  telefone_exibicao TEXT    NOT NULL DEFAULT '',
  localizacao       TEXT    NOT NULL DEFAULT '',
  foto_url          TEXT    NOT NULL DEFAULT '',
  atualizado_em     TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- ---------- Experiências ----------
CREATE TABLE IF NOT EXISTS experiencias (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  ordem     INTEGER NOT NULL DEFAULT 0,
  periodo   TEXT    NOT NULL DEFAULT '',
  cargo     TEXT    NOT NULL DEFAULT '',
  empresa   TEXT    NOT NULL DEFAULT '',
  atividades TEXT   NOT NULL DEFAULT '[]'   -- JSON: array de strings
);
CREATE INDEX IF NOT EXISTS idx_exp_ordem ON experiencias(ordem);

-- ---------- Formação ----------
CREATE TABLE IF NOT EXISTS formacao (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  ordem      INTEGER NOT NULL DEFAULT 0,
  tipo       TEXT    NOT NULL DEFAULT 'academica'  -- academica | extracurricular
       CHECK (tipo IN ('academica','extracurricular')),
  periodo    TEXT    NOT NULL DEFAULT '',
  curso      TEXT    NOT NULL DEFAULT '',
  instituicao TEXT   NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_form_tipo ON formacao(tipo, ordem);

-- ---------- Tecnologias (carrossel) ----------
CREATE TABLE IF NOT EXISTS tecnologias (
  id    INTEGER PRIMARY KEY AUTOINCREMENT,
  ordem INTEGER NOT NULL DEFAULT 0,
  nome  TEXT    NOT NULL,
  icone TEXT    NOT NULL DEFAULT ''
);

-- ---------- Estatísticas (cards de destaque) ----------
CREATE TABLE IF NOT EXISTS estatisticas (
  id     INTEGER PRIMARY KEY AUTOINCREMENT,
  ordem  INTEGER NOT NULL DEFAULT 0,
  numero TEXT    NOT NULL DEFAULT '',
  label  TEXT    NOT NULL DEFAULT ''
);

-- ---------- Habilidades com nota (atuacao / comportamental / proficiencia) ----------
CREATE TABLE IF NOT EXISTS habilidades (
  id      INTEGER PRIMARY KEY AUTOINCREMENT,
  tipo    TEXT    NOT NULL CHECK (tipo IN ('atuacao','comportamental','proficiencia')),
  ordem   INTEGER NOT NULL DEFAULT 0,
  nome    TEXT    NOT NULL,
  valor   INTEGER NOT NULL DEFAULT 0 CHECK (valor BETWEEN 0 AND 100)
);
CREATE INDEX IF NOT EXISTS idx_hab_tipo ON habilidades(tipo, ordem);

-- ---------- Projetos (portfólio) ----------
CREATE TABLE IF NOT EXISTS projetos (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  ordem     INTEGER NOT NULL DEFAULT 0,
  nome      TEXT    NOT NULL,
  descricao TEXT    NOT NULL DEFAULT '',
  stack     TEXT    NOT NULL DEFAULT '[]',  -- JSON: array de strings
  resultado TEXT    NOT NULL DEFAULT '',
  demo      TEXT    NOT NULL DEFAULT '',
  repo      TEXT    NOT NULL DEFAULT '',
  imagem    TEXT    NOT NULL DEFAULT '',
  logo      TEXT    NOT NULL DEFAULT '',
  cor       TEXT    NOT NULL DEFAULT '',
  icone     TEXT    NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_proj_ordem ON projetos(ordem);
