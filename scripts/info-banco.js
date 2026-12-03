/**
 * Mostra o conteúdo do banco SQLite em tabelas legíveis.
 * Uso: node scripts/info-banco.js
 */
const { db, ARQ_BANCO } = require("../db");

const linhas = (sql, ...p) => db.prepare(sql).all(...p);

console.log("Banco:", ARQ_BANCO, "\n");

const tabelas = linhas(
  "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
).map((t) => t.name);

for (const t of tabelas) {
  const n = db.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get().n;
  console.log(`── ${t.toUpperCase()} (${n} registro${n === 1 ? "" : "s"})`);
  if (n) {
    const rows = db.prepare(`SELECT * FROM ${t} LIMIT 30`).all();
    console.table(rows);
  }
  console.log();
}
