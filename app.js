/**
 * Currículo Sérgio Gil — backend Express + SQLite
 * Antes: lia/escrevia dados.json | Agora: lê/escreve data/curriculo.db
 * (cópia do anterior em app.js.bak-antes-sqlite)
 */
const express = require("express");
const fs = require("fs");
const path = require("path");
const session = require("express-session");
const multer = require("multer");
const db = require("./db");

const app = express();
app.set("view engine", "ejs");
app.set("trust proxy", 1);

app.use(express.urlencoded({ extended: true, limit: "2mb" }));
app.use(express.static("public"));

app.use(
  session({
    secret: process.env.SESSION_SECRET || (() => {
        // sem variável de ambiente, gera uma chave aleatória por processo
        // (as sessões caem ao reiniciar, mas nada fica exposto no código)
        if (process.env.NODE_ENV === "production") {
            console.warn("[aviso] SESSION_SECRET não definido: gerando chave temporária.");
        }
        return require("crypto").randomBytes(32).toString("hex");
    })(),
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production" && process.env.HTTPS === "1",
      maxAge: 1000 * 60 * 60 * 8,
    },
  }),
);

/* ---------- upload de imagem ---------- */
// No Render com disco persistente, UPLOADS_DIR aponta para o disco montado.
// Sem a variável, continua sendo public/uploads (iMac, v2, produção).
//
// Sem disco (plano Free), a pasta de uploads nasce vazia a cada deploy e a foto
// enviada pelo painel some. Nesse caso a foto é gravada em public/img, que está
// versionada no Git: ela continua valendo como padrão até alguém enviar outra.
const DIR_IMG = path.join(__dirname, "public", "img");

/*
 * O disco do Render é temporário no plano Free e persistente no Starter. Nos
 * dois casos, um arquivo enviado pelo painel vive fora do Git e some num
 * redeploy. Por isso a foto enviada vai SEMPRE para public/img, junto da foto
 * padrão versionada: se o deploy apagar o arquivo, o db/index.js volta para
 * /img/perfil.jpeg em vez de mostrar imagem quebrada.
 * UPLOADS_DIR continua valendo para quando o disco for o destino desejado.
 */
function escolherDirUploads() {
  const pedido = process.env.UPLOADS_DIR || "";
  if (pedido) {
    try {
      fs.mkdirSync(pedido, { recursive: true });
      fs.accessSync(pedido, fs.constants.W_OK);
      return pedido;
    } catch (e) {
      console.warn(`[upload] ${pedido} não gravável (${e.code || e.message}): usando public/img.`);
    }
  }
  fs.mkdirSync(DIR_IMG, { recursive: true });
  return DIR_IMG;
}

const DIR_UPLOADS = escolherDirUploads();

// Se os uploads moram fora de public/, serve /uploads deles.
const UPLOADS_EXTERNO =
  path.resolve(DIR_UPLOADS) !== path.resolve(__dirname, "public", "img") &&
  path.resolve(DIR_UPLOADS) !== path.resolve(__dirname, "public", "uploads");
if (UPLOADS_EXTERNO) {
  app.use("/uploads", express.static(DIR_UPLOADS));
}

const TIPOS_OK = new Set([".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg"]);

const upload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => cb(null, DIR_UPLOADS),
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      cb(null, "perfil-" + Date.now() + ext);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!TIPOS_OK.has(ext)) return cb(new Error("Formato de imagem não aceito"));
    cb(null, true);
  },
});

function verificarAutenticacao(req, res, next) {
  if (req.session.logado) return next();
  res.redirect("/login");
}

/* ---------- rotas ---------- */
app.get("/", (req, res) => res.render("index", db.lerTudo()));

app.get("/login", (req, res) => res.render("login", { erro: null }));

/*
 * Credenciais do painel.
 * Vêm do painel do Render (ADMIN_USER / ADMIN_PASS) quando existirem. Sem a
 * variável, vale o valor padrão do projeto: asasgil / asas18 — assim o login
 * continua funcionando mesmo quando alguém esquece de configurar a variável.
 * Para trocar, basta definir ADMIN_USER/ADMIN_PASS no Render.
 */
const ADMIN_USER_PADRAO = "asasgil";
const ADMIN_PASS_PADRAO = "asas18";

const usuarioDoPainel = () => String(process.env.ADMIN_USER || ADMIN_USER_PADRAO).trim();
const senhaDoPainel = () => String(process.env.ADMIN_PASS || ADMIN_PASS_PADRAO).trim();

app.post("/login", (req, res) => {
  const usuarioSalvo = usuarioDoPainel();
  const senhaSalva = senhaDoPainel();

  if (!senhaSalva) {
    console.error("[erro] senha do painel vazia: login desativado.");
    return res.status(503).render("login", { erro: "Login não configurado no servidor." });
  }

  const usuarioDigitado = String(req.body.usuario || "").trim();
  const senhaDigitada = String(req.body.senha || "");

  if (usuarioDigitado === usuarioSalvo && senhaDigitada === senhaSalva) {
    req.session.logado = true;
    req.session.save(() => res.redirect("/admin"));
  } else {
    res.status(401).render("login", { erro: "Usuário ou senha incorretos!" });
  }
});

app.get("/logout", (req, res) => {
  req.session.destroy(() => res.redirect("/"));
});

app.get("/admin", verificarAutenticacao, (req, res) => {
  res.render("admin", { ...db.lerTudo(), modoLeitura: MODO_LEITURA });
});

app.post("/admin", verificarAutenticacao, (req, res, next) => {
  upload.single("foto")(req, res, (err) => {
    if (err) {
      console.error("Falha no upload:", err.message);
      return res.status(400).render("admin", db.lerTudo());
    }
    console.log("[upload] arquivo recebido:", req.file ? req.file.filename : "(nenhum)",
                "| destino:", DIR_UPLOADS);
    try {
      // o caminho público depende de onde o arquivo foi gravado:
      // disco montado (/var/data/uploads) → /uploads/...  |  public/img → /img/...
      const caminhoFoto = req.file
        ? (path.resolve(DIR_UPLOADS) === path.resolve(DIR_IMG)
            ? "/img/" + req.file.filename
            : "/uploads/" + req.file.filename)
        : "";
      db.salvarTudo(req.body, caminhoFoto);
      res.redirect("/");
    } catch (e) {
      next(e);
    }
  });
});

/* ---------- modo leitura (Render plano free, sem disco persistente) ---------- */
/*
 * RENDER_READONLY=true  → o painel avisa que as alterações podem não sobreviver
 *                         a um deploy ou spin-down. Não bloqueia nada:
 *                         apenas informa, para não surpreender ninguém.
 */
const MODO_LEITURA = String(process.env.RENDER_READONLY || "").toLowerCase() === "true";
if (MODO_LEITURA) {
  console.warn("[aviso] RENDER_READONLY=true: sem disco persistente, " +
               "alterações feitas pelo painel podem ser perdidas no próximo deploy.");
}

app.get("/health", (req, res) => {
  try {
    db.db.prepare("SELECT 1").get();
    res.status(200).json({
      status: "ok",
      banco: "sqlite",
      arquivo: db.ARQ_BANCO,
      persistente: !MODO_LEITURA,
    });
  } catch (e) {
    res.status(500).json({ status: "erro", mensagem: e.message });
  }
});

// ---------------------------------------------------------------------------
// Currículo no formato Europass (A4, 3 páginas).
//  · /curriculo/europass  → HTML do modelo, montado do banco (db.lerTudo)
//  · /curriculo.pdf       → o PDF pronto (public/Curriculo-Europass-Sergio-Gil.pdf)
//
// Por que não gerar o PDF aqui: no Render não existe Chrome para imprimir HTML.
// O PDF é gerado no iMac (que tem Chrome) e vai versionado no repositório.
// Quando o conteúdo mudar, gere o PDF de novo e faça commit.
// ---------------------------------------------------------------------------
const PDF_PRONTOS = [
  "Curriculo-Europass-Sergio-Gil.pdf",
  path.join("europass", "Curriculo-Europass-Sergio-Gil.pdf"),
];

function arquivoDoPdf() {
  for (const rel of PDF_PRONTOS) {
    const abs = path.join(__dirname, "public", rel);
    if (fs.existsSync(abs)) return abs;
  }
  return null;
}

app.get("/curriculo/europass", (req, res) => {
  try {
    res.render("europass", db.lerTudo());
  } catch (e) {
    console.error("Falha ao montar o modelo Europass:", e.message);
    res.status(500).send("Não consegui montar o modelo Europass.");
  }
});

app.get("/curriculo.pdf", (req, res) => {
  const arq = arquivoDoPdf();
  if (!arq) {
    return res
      .status(404)
      .type("text/plain")
      .send("PDF do currículo não encontrado no repositório.");
  }
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader(
    "Content-Disposition",
    'inline; filename="' + path.basename(arq) + '"',
  );
  res.setHeader("Cache-Control", "public, max-age=300");
  res.sendFile(arq);
});

app.use((req, res) => res.status(404).send("Página não encontrada"));
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).send("Erro interno do servidor");
});

/* diagnóstico de credenciais (nunca imprime a senha) */
if (process.env.ADMIN_PASS) {
  console.log(`[login] credenciais vindas das variáveis do ambiente (usuário: ${usuarioDoPainel()})`);
} else {
  console.warn("[login] ADMIN_PASS não definida: usando a credencial padrão do projeto. " +
               "Defina ADMIN_USER e ADMIN_PASS no Render para trocar.");
}

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Servidor rodando em http://localhost:${PORT}`);
  console.log(`Banco SQLite: ${db.ARQ_BANCO}`);
});
