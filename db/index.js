/**
 * Camada de acesso ao banco SQLite.
 *
 * Usa node:sqlite (Node 22.5+) ou better-sqlite3 (Node 18/20) — a escolha é
 * automática, então o mesmo código roda no MacBook e no iMac Debian.
 *
 * Todas as funções devolvem objetos no MESMO formato do antigo dados.json,
 * para que as views EJS continuem funcionando sem alteração.
 */
const path = require("path");
const fs = require("fs");

/* ---------- escolha do driver ---------- */
let Database;
try {
  Database = require("node:sqlite").DatabaseSync;
} catch (_) {
  try {
    Database = require("better-sqlite3");
  } catch (_) {
    throw new Error(
      "Nenhum driver SQLite disponível. Use Node >= 22.5 ou instale better-sqlite3.",
    );
  }
}

const DIR_DADOS = process.env.DATA_DIR || path.join(__dirname, "..", "data");
const ARQ_BANCO = process.env.DB_PATH || path.join(DIR_DADOS, "curriculo.db");

if (!fs.existsSync(DIR_DADOS)) fs.mkdirSync(DIR_DADOS, { recursive: true });

const db = new Database(ARQ_BANCO);
db.exec("PRAGMA journal_mode = WAL;");
db.exec("PRAGMA foreign_keys = ON;");

/* ---------- criação do esquema ---------- */
db.exec(`
CREATE TABLE IF NOT EXISTS perfil (
  id                INTEGER PRIMARY KEY CHECK (id = 1),
  nome              TEXT NOT NULL,
  cargo             TEXT NOT NULL DEFAULT '',
  email             TEXT NOT NULL DEFAULT '',
  telefone_link     TEXT NOT NULL DEFAULT '',
  telefone_exibicao TEXT NOT NULL DEFAULT '',
  localizacao       TEXT NOT NULL DEFAULT '',
  foto_url          TEXT NOT NULL DEFAULT '',
  atualizado_em     TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS experiencias (
  id INTEGER PRIMARY KEY AUTOINCREMENT, ordem INTEGER NOT NULL DEFAULT 0,
  periodo TEXT NOT NULL DEFAULT '', cargo TEXT NOT NULL DEFAULT '',
  empresa TEXT NOT NULL DEFAULT '', atividades TEXT NOT NULL DEFAULT '[]'
);
CREATE TABLE IF NOT EXISTS formacao (
  id INTEGER PRIMARY KEY AUTOINCREMENT, ordem INTEGER NOT NULL DEFAULT 0,
  tipo TEXT NOT NULL DEFAULT 'academica' CHECK (tipo IN ('academica','extracurricular')),
  periodo TEXT NOT NULL DEFAULT '', curso TEXT NOT NULL DEFAULT '',
  instituicao TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS tecnologias (
  id INTEGER PRIMARY KEY AUTOINCREMENT, ordem INTEGER NOT NULL DEFAULT 0,
  nome TEXT NOT NULL, icone TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS estatisticas (
  id INTEGER PRIMARY KEY AUTOINCREMENT, ordem INTEGER NOT NULL DEFAULT 0,
  numero TEXT NOT NULL DEFAULT '', label TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS habilidades (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tipo TEXT NOT NULL CHECK (tipo IN ('atuacao','comportamental','proficiencia')),
  ordem INTEGER NOT NULL DEFAULT 0, nome TEXT NOT NULL,
  valor INTEGER NOT NULL DEFAULT 0 CHECK (valor BETWEEN 0 AND 100)
);
CREATE TABLE IF NOT EXISTS projetos (
  id INTEGER PRIMARY KEY AUTOINCREMENT, ordem INTEGER NOT NULL DEFAULT 0,
  nome TEXT NOT NULL, descricao TEXT NOT NULL DEFAULT '',
  stack TEXT NOT NULL DEFAULT '[]', resultado TEXT NOT NULL DEFAULT '',
  demo TEXT NOT NULL DEFAULT '', repo TEXT NOT NULL DEFAULT '',
  imagem TEXT NOT NULL DEFAULT '', logo TEXT NOT NULL DEFAULT '',
  cor TEXT NOT NULL DEFAULT '', icone TEXT NOT NULL DEFAULT ''
);
`);

/* ---------- utilitários ---------- */
const lista = (v) => (Array.isArray(v) ? v : v === undefined || v === null ? [] : [v]);
const texto = (v) => String(v === undefined || v === null ? "" : v).trim();
const num = (v, padrao = 0) => {
  const n = parseInt(v, 10);
  return Number.isFinite(n) ? Math.max(0, Math.min(100, n)) : padrao;
};
const jsonArr = (s) => {
  try {
    const v = JSON.parse(s || "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
};
const urlOk = (u) => (/^https?:\/\//i.test(texto(u)) ? texto(u) : "");

/* ---------- leitura ---------- */
function lerTudo() {
  const p = db.prepare("SELECT * FROM perfil WHERE id = 1").get() || {};

  const habilidades = db
    .prepare("SELECT tipo, nome, valor FROM habilidades ORDER BY tipo, ordem, id")
    .all();

  const porTipo = (tipo) =>
    habilidades.filter((h) => h.tipo === tipo).map(({ nome, valor }) => ({ nome, valor }));

  const formacao = db
    .prepare("SELECT tipo, periodo, curso, instituicao FROM formacao ORDER BY tipo, ordem, id")
    .all();

  // Foto padrão versionada no Git: usada quando o banco não tem foto ou quando
  // a foto salva sumiu (upload feito no plano Free, sem disco, apagado no deploy).
  const FOTO_VERSIONADA = "/img/perfil.jpeg";
  const fotoValida = (u) => {
    if (!u) return false;
    if (/^https?:\/\//i.test(u)) return true;
    try {
      const arq = path.join(__dirname, "..", "public", String(u).replace(/^\/+/, ""));
      return fs.existsSync(arq);
    } catch {
      return false;
    }
  };

  return {
    nome: p.nome || "",
    cargo: p.cargo || "",
    email: p.email || "",
    telefoneLink: p.telefone_link || "",
    telefoneExibicao: p.telefone_exibicao || "",
    localizacao: p.localizacao || "",
    fotoUrl: fotoValida(p.foto_url) ? p.foto_url : FOTO_VERSIONADA,

    experiencias: db
      .prepare("SELECT periodo, cargo, empresa, atividades FROM experiencias ORDER BY ordem, id")
      .all()
      .map((e) => ({
        periodo: e.periodo,
        cargo: e.cargo,
        empresa: e.empresa,
        atividades: jsonArr(e.atividades),
      })),

    formacao: formacao
      .filter((f) => f.tipo === "academica")
      .map(({ periodo, curso, instituicao }) => ({ periodo, curso, instituicao })),

    extracurricular: formacao
      .filter((f) => f.tipo === "extracurricular")
      .map(({ periodo, curso, instituicao }) => ({ periodo, curso, instituicao })),

    tecnologias: db
      .prepare("SELECT nome, icone FROM tecnologias ORDER BY ordem, id")
      .all(),

    estatisticas: db
      .prepare("SELECT numero, label FROM estatisticas ORDER BY ordem, id")
      .all(),

    atuacao: porTipo("atuacao"),
    comportamental: porTipo("comportamental"),
    proficiencia: porTipo("proficiencia"),

    projetos: db
      .prepare(
        "SELECT nome, descricao, stack, resultado, demo, repo, imagem, logo, cor, icone FROM projetos ORDER BY ordem, id",
      )
      .all()
      .map((p2) => ({
        nome: p2.nome,
        descricao: p2.descricao,
        stack: jsonArr(p2.stack),
        resultado: p2.resultado,
        demo: p2.demo,
        repo: p2.repo,
        imagem: p2.imagem,
        logo: p2.logo,
        cor: p2.cor,
        icone: p2.icone,
      })),
  };
}

/* ---------- gravação (tudo numa transação) ---------- */
function salvarTudo(body, arquivoFoto) {
  const corpo = (b) => {
    /* perfil */
    db.prepare(
      `INSERT INTO perfil (id, nome, cargo, email, telefone_link, telefone_exibicao, localizacao, foto_url, atualizado_em)
       VALUES (1, ?, ?, ?, ?, ?, ?, COALESCE(NULLIF(?, ''), (SELECT foto_url FROM perfil WHERE id = 1), ''), datetime('now'))
       ON CONFLICT(id) DO UPDATE SET
         nome = excluded.nome, cargo = excluded.cargo, email = excluded.email,
         telefone_link = excluded.telefone_link, telefone_exibicao = excluded.telefone_exibicao,
         localizacao = excluded.localizacao,
         foto_url = CASE WHEN excluded.foto_url <> '' THEN excluded.foto_url ELSE perfil.foto_url END,
         atualizado_em = datetime('now')`,
    ).run(
      texto(b.nome),
      texto(b.cargo),
      texto(b.email),
      texto(b.telefoneLink),
      texto(b.telefoneExibicao),
      texto(b.localizacao),
      texto(arquivoFoto),
    );

    /* experiências — só substitui se o formulário enviou o campo */
    if (b.exp_cargo !== undefined || b.experiencias !== undefined) {
      const arr = lista(b.exp_cargo).length
        ? lista(b.exp_cargo).map((c, i) => ({
            periodo: texto(lista(b.exp_periodo)[i]),
            cargo: texto(c),
            empresa: texto(lista(b.exp_empresa)[i]),
            atividades: lista(b.exp_atividades)[i] || "",
          }))
        : safeJson(b.experiencias).map((e) => ({
            periodo: texto(e.periodo),
            cargo: texto(e.cargo),
            empresa: texto(e.empresa),
            atividades: e.atividades || [],
          }));

      db.prepare("DELETE FROM experiencias").run();
      const ins = db.prepare(
        "INSERT INTO experiencias (ordem, periodo, cargo, empresa, atividades) VALUES (?,?,?,?,?)",
      );
      arr
        .filter((e) => e.cargo || e.empresa)
        .forEach((e, i) =>
          ins.run(
            i,
            e.periodo,
            e.cargo,
            e.empresa,
            JSON.stringify(lista(e.atividades).map(texto).filter(Boolean)),
          ),
        );
    }

    /* formação acadêmica */
    if (b.form_curso !== undefined || b.formacao !== undefined) {
      gravarFormacao("academica", b, "form", b.formacao);
    }
    /* extracurricular */
    if (b.extra_curso !== undefined || b.extracurricular !== undefined) {
      gravarFormacao("extracurricular", b, "extra", b.extracurricular);
    }

    /* tecnologias */
    if (b.tech_nome !== undefined) {
      db.prepare("DELETE FROM tecnologias").run();
      const ins = db.prepare("INSERT INTO tecnologias (ordem, nome, icone) VALUES (?,?,?)");
      lista(b.tech_nome)
        .map((n, i) => ({ nome: texto(n), icone: texto(lista(b.tech_icone)[i]) }))
        .filter((t) => t.nome)
        .forEach((t, i) => ins.run(i, t.nome, t.icone));
    }

    /* estatísticas */
    if (b.stat_numero !== undefined) {
      db.prepare("DELETE FROM estatisticas").run();
      const ins = db.prepare("INSERT INTO estatisticas (ordem, numero, label) VALUES (?,?,?)");
      lista(b.stat_numero)
        .map((n, i) => ({ numero: texto(n), label: texto(lista(b.stat_label)[i]) }))
        .filter((s) => s.numero || s.label)
        .forEach((s, i) => ins.run(i, s.numero, s.label));
    }

    /* habilidades: atuacao / comportamental / proficiencia */
    gravarHabilidades("atuacao", b.atuacao_nome, b.atuacao_valor, b.atuacao);
    gravarHabilidades("comportamental", b.comp_nome, b.comp_valor, b.comportamental);
    gravarHabilidades("proficiencia", b.prof_nome, b.prof_valor, b.proficiencia);

    /* projetos */
    if (b.proj_nome !== undefined) {
      db.prepare("DELETE FROM projetos").run();
      const ins = db.prepare(
        `INSERT INTO projetos (ordem, nome, descricao, stack, resultado, demo, repo, imagem, logo, cor, icone)
         VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
      );
      const campo = (k, i) => texto(lista(b[k])[i]);
      lista(b.proj_nome)
        .map((nome, i) => ({
          nome: texto(nome),
          descricao: campo("proj_descricao", i),
          stack: campo("proj_stack", i)
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
          resultado: campo("proj_resultado", i),
          demo: urlOk(campo("proj_demo", i)),
          repo: urlOk(campo("proj_repo", i)),
          imagem: campo("proj_imagem", i),
          logo: campo("proj_logo", i),
          cor: campo("proj_cor", i),
          icone: campo("proj_icone", i),
        }))
        .filter((p2) => p2.nome)
        .forEach((p2, i) =>
          ins.run(
            i,
            p2.nome,
            p2.descricao,
            JSON.stringify(p2.stack),
            p2.resultado,
            p2.demo,
            p2.repo,
            p2.imagem,
            p2.logo,
            p2.cor,
            p2.icone,
          ),
        );
    }
  };

  function gravarFormacao(tipo, b, pref, jsonCampo) {
    const cursos = lista(b[`${pref}_curso`]);
    let arr;
    if (cursos.length) {
      arr = cursos.map((c, i) => ({
        periodo: texto(lista(b[`${pref}_periodo`])[i]),
        curso: texto(c),
        instituicao: texto(lista(b[`${pref}_inst`])[i]),
      }));
    } else if (jsonCampo !== undefined) {
      arr = safeJson(jsonCampo).map((f) => ({
        periodo: texto(f.periodo),
        curso: texto(f.curso),
        instituicao: texto(f.instituicao || f.inst),
      }));
    } else {
      return;
    }

    db.prepare("DELETE FROM formacao WHERE tipo = ?").run(tipo);
    const ins = db.prepare(
      "INSERT INTO formacao (ordem, tipo, periodo, curso, instituicao) VALUES (?,?,?,?,?)",
    );
    arr
      .filter((f) => f.curso || f.instituicao)
      .forEach((f, i) => ins.run(i, tipo, f.periodo, f.curso, f.instituicao));
  }

  function gravarHabilidades(tipo, nomes, valores, jsonCampo) {
    if (nomes === undefined && jsonCampo === undefined) return;
    const arr = nomes !== undefined
      ? lista(nomes).map((n, i) => ({ nome: texto(n), valor: num(lista(valores)[i]) }))
      : safeJson(jsonCampo).map((h) => ({ nome: texto(h.nome), valor: num(h.valor) }));

    db.prepare("DELETE FROM habilidades WHERE tipo = ?").run(tipo);
    const ins = db.prepare("INSERT INTO habilidades (tipo, ordem, nome, valor) VALUES (?,?,?,?)");
    arr
      .filter((h) => h.nome)
      .forEach((h, i) => ins.run(tipo, i, h.nome, h.valor));
  }

  // transação portátil: serve tanto para node:sqlite quanto para better-sqlite3
  if (typeof db.transaction === "function") {
    db.transaction(corpo)(body);
  } else {
    db.exec("BEGIN");
    try {
      corpo(body);
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }
  return lerTudo();
}

function safeJson(s) {
  if (s === undefined || s === null || s === "") return [];
  if (typeof s !== "string") return Array.isArray(s) ? s : [];
  try {
    const v = JSON.parse(s);
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

/* ---------- importação do dados.json ---------- */
function bancoVazio() {
  const p = db.prepare("SELECT COUNT(*) AS n FROM perfil").get();
  return !p || p.n === 0;
}

function importarJson(caminhoJson) {
  // os marcadores {{DEMO_...}} viram os links reais do ambiente antes de entrar
  const bruto = aplicarPlaceholders(JSON.parse(fs.readFileSync(caminhoJson, "utf8")));
  const body = {
    nome: bruto.nome,
    cargo: bruto.cargo,
    email: bruto.email,
    telefoneLink: bruto.telefoneLink,
    telefoneExibicao: bruto.telefoneExibicao,
    localizacao: bruto.localizacao,
    experiencias: JSON.stringify(bruto.experiencias || []),
    formacao: JSON.stringify(bruto.formacao || []),
    extracurricular: JSON.stringify(bruto.extracurricular || []),
    tecnologias: bruto.tecnologias || [],
    estatisticas: bruto.estatisticas || [],
    atuacao: JSON.stringify(bruto.atuacao || []),
    comportamental: JSON.stringify(bruto.comportamental || []),
    proficiencia: JSON.stringify(bruto.proficiencia || []),
  };
  // usa os caminhos de array (nomes/valores) para habilidades e afins
  if (Array.isArray(bruto.tecnologias)) {
    body.tech_nome = bruto.tecnologias.map((t) => t.nome);
    body.tech_icone = bruto.tecnologias.map((t) => t.icone);
  }
  if (Array.isArray(bruto.estatisticas)) {
    body.stat_numero = bruto.estatisticas.map((s) => s.numero);
    body.stat_label = bruto.estatisticas.map((s) => s.label);
  }
  if (Array.isArray(bruto.projetos)) {
    body.proj_nome = bruto.projetos.map((p) => p.nome);
    body.proj_descricao = bruto.projetos.map((p) => p.descricao);
    body.proj_stack = bruto.projetos.map((p) => (p.stack || []).join(", "));
    body.proj_resultado = bruto.projetos.map((p) => p.resultado || "");
    body.proj_demo = bruto.projetos.map((p) => p.demo || "");
    body.proj_repo = bruto.projetos.map((p) => p.repo || "");
    body.proj_imagem = bruto.projetos.map((p) => p.imagem || "");
    body.proj_logo = bruto.projetos.map((p) => p.logo || "");
    body.proj_cor = bruto.projetos.map((p) => p.cor || "");
    body.proj_icone = bruto.projetos.map((p) => p.icone || "");
  }

  salvarTudo(body, bruto.fotoUrl ? bruto.fotoUrl.replace(/^\/uploads\//, "") : "");
  if (bruto.fotoUrl) {
    db.prepare("UPDATE perfil SET foto_url = ? WHERE id = 1").run(bruto.fotoUrl);
  }
  return lerTudo();
}

/* ---------- semeadura automática na primeira execução ---------- */
/*
 * Numa instalação nova o banco nasce vazio. Se existir um dados.json ao lado
 * do projeto (dados de exemplo ou backup), ele é importado uma única vez,
 * para que a página não suba em branco.
 */
function semearSeVazio() {
  try {
    // Sem disco persistente (plano Free do Render), o banco nasce do zero a
    // cada deploy. Isso NÃO é "alteração do dados.json": não faz sentido
    // reimportar por hash nem poluir o log com "semente alterada".
    const semDisco = !process.env.DATA_DIR;
    const fs = require("fs");
    const path = require("path");
    // No Render o conteúdo vive em deploy/render/dados.json, apontado por
    // DADOS_JSON. Sem a variável, usa o dados.json da raiz.
    const caminho =
      process.env.DADOS_JSON || path.join(__dirname, "..", "dados.json");
    if (!fs.existsSync(caminho)) return false;

    if (semDisco) {
      // banco novo = importa; banco já semeado nesta instância = não faz nada
      if (!bancoVazio()) return false;
      importarJson(caminho);
      marcarSemente(caminho);
      console.log("[db] banco vazio (sem disco): dados.json importado.");
      return true;
    }

    if (!bancoVazio()) {
      // Banco já existe. Por padrão ele manda — mas se a semente mudou desde a
      // última importação, o conteúdo novo é aplicado. Sem isso, uma correção
      // no dados.json nunca chega ao banco que já está no disco.
      if (sementeInalterada()) return false;
      importarJson(caminho);
      console.log("[db] semente alterada: conteúdo de dados.json reaplicado.");
      return true;
    }

    importarJson(caminho);
    marcarSemente(caminho);
    console.log("[db] banco vazio: dados.json importado na primeira execução.");
    return true;
  } catch (e) {
    console.warn("[db] não foi possível semear o banco:", e.message);
    return false;
  }
}

/* ---------- controle da semente (hash do dados.json) ---------- */
/*
 * Guarda o hash do último dados.json importado numa tabela própria. Se o
 * arquivo mudar, o conteúdo é reaplicado mesmo com o banco já populado.
 */
function criarControleSemente() {
  db.exec(`CREATE TABLE IF NOT EXISTS _semente (
    chave TEXT PRIMARY KEY,
    valor TEXT NOT NULL
  )`);
}

/* ---------- placeholders de links (dados.json) ---------- */
/*
 * Os links dos projetos são diferentes no Mac, no iMac e no Render. Em vez de
 * gravar um IP de rede local no arquivo, o dados.json traz marcadores:
 *
 *   {{DEMO_SUECA}}  {{DEMO_ARENA}}  {{DEMO_IPTV}}
 *
 * e o valor de cada um vem da variável de ambiente com o mesmo nome. Sem a
 * variável, o marcador é removido (o card fica sem o botão "Abrir projeto"),
 * nunca aparece na página.
 */
function aplicarPlaceholders(dados) {
  const trocar = (v) =>
    typeof v === "string"
      ? v.replace(/\{\{([A-Z0-9_]+)\}\}/g, (_, chave) => {
          const valor = String(process.env[chave] || "").trim();
          return /^https?:\/\//i.test(valor) ? valor : "";
        })
      : v;

  const saida = JSON.parse(JSON.stringify(dados));
  for (const p of saida.projetos || []) {
    p.demo = trocar(p.demo);
    p.repo = trocar(p.repo);
    if (p.imagem) p.imagem = trocar(p.imagem);
  }
  return saida;
}

function hashArquivo(caminho) {
  const fs = require("fs");
  const crypto = require("crypto");
  return crypto.createHash("sha256").update(fs.readFileSync(caminho)).digest("hex");
}

function marcarSemente(caminho) {
  try {
    criarControleSemente();
    db.prepare(
      "INSERT INTO _semente (chave, valor) VALUES ('dados_json', ?) " +
        "ON CONFLICT(chave) DO UPDATE SET valor = excluded.valor"
    ).run(hashArquivo(caminho));
  } catch (e) {
    console.warn("[db] não foi possível registrar o hash da semente:", e.message);
  }
}

function sementeInalterada() {
  try {
    criarControleSemente();
    const linha = db
      .prepare("SELECT valor FROM _semente WHERE chave = 'dados_json'")
      .get();
    const caminho =
      process.env.DADOS_JSON || require("path").join(__dirname, "..", "dados.json");
    if (!linha) {
      // banco antigo, sem registro: considera alterada para aplicar uma vez
      return false;
    }
    return linha.valor === hashArquivo(caminho);
  } catch (e) {
    return false;
  }
}

semearSeVazio();

module.exports = { db, lerTudo, salvarTudo, importarJson, bancoVazio, semearSeVazio, ARQ_BANCO };
