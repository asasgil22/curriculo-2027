#!/usr/bin/env node
/**
 * scripts/preparar-render.cjs
 *
 * PREPARAÇÃO LOCAL para o deploy no Render. NÃO roda no Render.
 *
 * Uso:
 *   node scripts/preparar-render.cjs            → só verifica e mostra o relatório
 *   node scripts/preparar-render.cjs --aplicar  → aplica as correções seguras
 *
 * O que ele faz:
 *   1. Confere a versão do Node (deve ser 22.x, por causa do better-sqlite3)
 *   2. Confere se better-sqlite3 declara suporte à versão do Render
 *   3. Confere os arquivos que o Render exige (.node-version, render.yaml, dados.json)
 *   4. Confere se as variáveis obrigatórias estão documentadas
 *   5. Gera um SESSION_SECRET pronto para colar no painel
 *   6. Lista o que ainda falta você fazer no painel do Render
 *
 * Nunca escreve em app.js, views/ ou db/. Só lê e relata.
 */

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const RAIZ = path.join(__dirname, "..");
const APLICAR = process.argv.includes("--aplicar");

const VERDE = "\x1b[32m";
const VERM = "\x1b[31m";
const AMAR = "\x1b[33m";
const AZUL = "\x1b[36m";
const NEG = "\x1b[1m";
const FIM = "\x1b[0m";

const ok = (m) => console.log(`  ${VERDE}✔${FIM} ${m}`);
const erro = (m) => console.log(`  ${VERM}’${FIM} ${m}`);
const aviso = (m) => console.log(`  ${AMAR}!${FIM} ${m}`);
const info = (m) => console.log(`  ${AZUL}·${FIM} ${m}`);

let problemas = 0;
let consertos = 0;

console.log(`\n${NEG}═══ Preparação para o Render ═══${FIM}\n`);

/* ─────────────────────────────────────────────────────────────
   1. Versão do Node exigida
   ───────────────────────────────────────────────────────────── */
console.log(`${NEG}1. Versão do Node${FIM}`);

const NODE_ALVO = "22.23.5";
const arqNodeVersion = path.join(RAIZ, ".node-version");

if (fs.existsSync(arqNodeVersion)) {
  const atual = fs.readFileSync(arqNodeVersion, "utf8").trim();
  if (atual === NODE_ALVO) {
    ok(`.node-version = ${atual}`);
  } else {
    aviso(`.node-version = ${atual} (esperado ${NODE_ALVO})`);
    if (APLICAR) {
      fs.writeFileSync(arqNodeVersion, NODE_ALVO + "\n");
      ok(`corrigido para ${NODE_ALVO}`);
      consertos++;
    } else {
      problemas++;
    }
  }
} else {
  erro(".node-version não existe — o Render vai pegar o LTS mais novo (Node 26)");
  if (APLICAR) {
    fs.writeFileSync(arqNodeVersion, NODE_ALVO + "\n");
    ok(`criado com ${NODE_ALVO}`);
    consertos++;
  } else {
    problemas++;
  }
}

info(`Node rodando aqui: ${process.version}`);

/* ─────────────────────────────────────────────────────────────
   2. better-sqlite3 — o módulo nativo que quebra
   ───────────────────────────────────────────────────────────── */
console.log(`\n${NEG}2. better-sqlite3${FIM}`);

const pkg = JSON.parse(fs.readFileSync(path.join(RAIZ, "package.json"), "utf8"));
const versaoDeclarada = pkg.dependencies?.["better-sqlite3"];

// 12.11.1 é a única que declara suporte de Node 20 a 26
const COMPATIVEIS = ["^12.11.1", "12.11.1", "^12.11.0", "~12.11.1"];

if (COMPATIVEIS.includes(versaoDeclarada)) {
  ok(`versão ${versaoDeclarada} — declara suporte a Node 20–26`);
} else {
  erro(`versão ${versaoDeclarada} — pode não compilar no Node do Render`);
  info("a versão 12.11.1 é a que cobre 20, 22, 23, 24, 25 e 26");
  if (APLICAR) {
    pkg.dependencies["better-sqlite3"] = "^12.11.1";
    fs.writeFileSync(
      path.join(RAIZ, "package.json"),
      JSON.stringify(pkg, null, 2) + "\n"
    );
    ok("package.json atualizado para ^12.11.1 — rode `npm install`");
    consertos++;
  } else {
    problemas++;
  }
}

if (pkg.engines?.node) {
  ok(`engines.node = ${pkg.engines.node}`);
  if (pkg.engines.node !== "22.x") {
    aviso('recomendado "22.x" (o ">=20" aceita o 26, que quebra a compilação)');
  }
} else {
  aviso("package.json sem campo engines.node");
}

/* ─────────────────────────────────────────────────────────────
   3. Arquivos do Render
   ───────────────────────────────────────────────────────────── */
console.log(`\n${NEG}3. Arquivos de deploy${FIM}`);

const arquivos = [
  ["render.yaml", "Blueprint (raiz — o Render lê este)"],
  ["deploy/render/render.yaml", "Blueprint (cópia de referência)"],
  ["deploy/render/dados.json", "conteúdo semeado na 1ª execução"],
  ["deploy/render/LEIA-ME.md", "guia do deploy"],
];

for (const [rel, desc] of arquivos) {
  const p = path.join(RAIZ, rel);
  if (fs.existsSync(p)) {
    const kb = (fs.statSync(p).size / 1024).toFixed(1);
    ok(`${rel} (${kb} KB) — ${desc}`);
  } else {
    erro(`${rel} não existe — ${desc}`);
    problemas++;
  }
}

/* ─────────────────────────────────────────────────────────────
   4. render.yaml — valores essenciais
   ───────────────────────────────────────────────────────────── */
console.log(`\n${NEG}4. render.yaml${FIM}`);

const caminhoYml = path.join(RAIZ, "render.yaml");
if (!fs.existsSync(caminhoYml)) {
  erro("render.yaml não está na RAIZ do repositório — o Render não vai encontrá-lo");
  problemas++;
}
const yml = fs.existsSync(caminhoYml)
  ? fs.readFileSync(caminhoYml, "utf8")
  : "";
const ehFree = /^\s*plan:\s*free\s*$/m.test(yml);
if (ehFree) aviso("plano FREE detectado: sem disco, o /admin não persiste");
else ok("plano com disco persistente detectado");
const exigencias = [
  ["runtime: node", "runtime Node"],
  ["buildCommand: npm install", "build"],
  ["startCommand: npm run start", "start"],
  ["healthCheckPath: /health", "health check"],
  ["sync: false", "segredos fora do Git"],
];

if (ehFree) {
  exigencias.push(["RENDER_READONLY", "aviso de modo leitura no /admin"]);
} else {
  exigencias.push(
    ["plan: starter", "plano com disco persistente"],
    ["mountPath: /var/data", "disco persistente"],
    ["key: DATA_DIR", "banco no disco"],
    ["key: UPLOADS_DIR", "uploads no disco"]
  );
}

for (const [trecho, desc] of exigencias) {
  if (yml.includes(trecho)) {
    ok(`${trecho} — ${desc}`);
  } else {
    aviso(`${trecho} ausente — ${desc}`);
  }
}

// NODE_VERSION como env var perde para o .node-version; só avisa se for de verdade
if (/^\s*-\s*key:\s*NODE_VERSION/m.test(yml)) {
  aviso("NODE_VERSION declarada: é ignorada quando existe .node-version");
}

/* ─────────────────────────────────────────────────────────────
   4b. Conteúdo das imagens no dados.json
   ───────────────────────────────────────────────────────────── */
console.log(`\n${NEG}4b. Imagens no conteúdo${FIM}`);

try {
  const dados = JSON.parse(
    fs.readFileSync(path.join(RAIZ, "deploy/render/dados.json"), "utf8")
  );
  const semLogo = (dados.projetos || []).filter((p) => !p.logo);

  if (semLogo.length === 0) {
    ok(`${dados.projetos.length} projeto(s) com logo definida`);
  } else {
    erro(`${semLogo.length} projeto(s) sem logo — o card mostra só o ícone:`);
    semLogo.forEach((p) => info(`  "${p.nome}"`));
    problemas++;
  }

  // a imagem referenciada existe no repositório?
  for (const p of dados.projetos || []) {
    if (!p.logo || !p.logo.startsWith("/")) continue;
    const disco = path.join(RAIZ, "public", p.logo);
    if (fs.existsSync(disco)) {
      ok(`${p.logo} existe em public/`);
    } else {
      erro(`${p.logo} NÃO existe em public/ — imagem quebrada`);
      problemas++;
    }
  }

  if (dados.fotoUrl && dados.fotoUrl.startsWith("/uploads/")) {
    const arq = path.join(RAIZ, "public", dados.fotoUrl);
    if (!fs.existsSync(arq)) {
      aviso(`fotoUrl ${dados.fotoUrl} não está no repositório (uploads é ignorado)`);
    }
  }
} catch (e) {
  erro(`não consegui ler deploy/render/dados.json: ${e.message}`);
  problemas++;
}

/* ─────────────────────────────────────────────────────────────
   5. Segredos para colar no painel
   ───────────────────────────────────────────────────────────── */
console.log(`\n${NEG}5. Variáveis para o painel (Environment)${FIM}`);
console.log(`  ${AMAR}Estes valores não ficam no Git — cole direto no Render.${FIM}\n`);

const segredo = crypto.randomBytes(32).toString("hex");
console.log(`  ${NEG}ADMIN_PASS${FIM}     = ${AMAR}(você escolhe)${FIM}`);
console.log(`  ${NEG}SESSION_SECRET${FIM} = ${VERDE}${segredo}${FIM}`);
console.log(`\n  ${AZUL}→${FIM} Cole o SESSION_SECRET acima em Environment.`);
console.log(`  ${AZUL}→${FIM} Ele muda a cada execução deste script; qualquer um serve.`);

/* ─────────────────────────────────────────────────────────────
   6. Checagens que dependem do conteúdo do projeto
   ───────────────────────────────────────────────────────────── */
console.log(`\n${NEG}6. Consistência do projeto${FIM}`);

// a rota /health existe?
const appJs = fs.readFileSync(path.join(RAIZ, "app.js"), "utf8");
if (appJs.includes('app.get("/health"')) ok('rota /health presente em app.js');
else { erro('rota /health ausente — o health check do Render falha'); problemas++; }

// o banco respeita DATA_DIR?
const dbJs = fs.readFileSync(path.join(RAIZ, "db/index.js"), "utf8");
if (dbJs.includes("process.env.DATA_DIR")) ok("db/index.js respeita DATA_DIR");
else { erro("db/index.js ignora DATA_DIR — o banco não vai para o disco"); problemas++; }

if (dbJs.includes("process.env.DADOS_JSON")) ok("db/index.js respeita DADOS_JSON");
else aviso("db/index.js ignora DADOS_JSON — usará o dados.json da raiz");

// uploads respeitam UPLOADS_DIR?
if (appJs.includes("process.env.UPLOADS_DIR")) ok("app.js respeita UPLOADS_DIR");
else { erro("app.js ignora UPLOADS_DIR — uploads somem no deploy"); problemas++; }

/* ─────────────────────────────────────────────────────────────
   Resumo
   ───────────────────────────────────────────────────────────── */
console.log(`\n${NEG}═══ Resumo ═══${FIM}\n`);

if (consertos > 0) {
  console.log(`  ${VERDE}${consertos} correção(ões) aplicada(s).${FIM}`);
  console.log(`  ${AMAR}Rode "npm install" e faça commit das mudanças.${FIM}\n`);
}

if (problemas === 0) {
  console.log(`  ${VERDE}${NEG}Tudo pronto para o deploy.${FIM}\n`);
} else {
  console.log(`  ${VERM}${NEG}${problemas} problema(s) a resolver.${FIM}`);
  console.log(`  Rode com ${NEG}--aplicar${FIM} para corrigir o que for seguro.\n`);
}

console.log(`  ${NEG}Próximos passos no painel do Render:${FIM}`);
console.log(`   1. New → Blueprint → repositório asasgil22/curriculo-2027`);
console.log(`   2. Environment → preencher ADMIN_PASS e SESSION_SECRET`);
console.log(`   3. Deploy → conferir em /health se aparece "persistente": true\n`);

process.exit(problemas > 0 && !APLICAR ? 1 : 0);
