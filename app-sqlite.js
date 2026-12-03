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
    secret: process.env.SESSION_SECRET || "troque-esta-chave",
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
const DIR_UPLOADS = path.join(__dirname, "public", "uploads");
if (!fs.existsSync(DIR_UPLOADS)) fs.mkdirSync(DIR_UPLOADS, { recursive: true });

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

app.post("/login", (req, res) => {
  const usuarioSalvo = process.env.ADMIN_USER || "admin";
  const senhaSalva = process.env.ADMIN_PASS || "Sog+123+#";

  if (req.body.usuario === usuarioSalvo && req.body.senha === senhaSalva) {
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
  res.render("admin", db.lerTudo());
});

app.post("/admin", verificarAutenticacao, (req, res, next) => {
  upload.single("foto")(req, res, (err) => {
    if (err) {
      console.error("Falha no upload:", err.message);
      return res.status(400).render("admin", db.lerTudo());
    }
    try {
      db.salvarTudo(req.body, req.file ? "/uploads/" + req.file.filename : "");
      res.redirect("/");
    } catch (e) {
      next(e);
    }
  });
});

app.get("/health", (req, res) => {
  try {
    db.db.prepare("SELECT 1").get();
    res.status(200).json({ status: "ok", banco: "sqlite", arquivo: db.ARQ_BANCO });
  } catch (e) {
    res.status(500).json({ status: "erro", mensagem: e.message });
  }
});

app.use((req, res) => res.status(404).send("Página não encontrada"));
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).send("Erro interno do servidor");
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Servidor rodando em http://localhost:${PORT}`);
  console.log(`Banco SQLite: ${db.ARQ_BANCO}`);
});
