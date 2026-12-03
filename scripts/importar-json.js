/**
 * Importa o dados.json para o banco SQLite.
 * Uso: node scripts/importar-json.js [caminho/dados.json]
 *      node scripts/importar-json.js --forcar   (recria do zero)
 */
const path = require("path");
const fs = require("fs");
const { lerTudo, importarJson, bancoVazio, ARQ_BANCO, db } = require("../db");

const args = process.argv.slice(2);
const forcar = args.includes("--forcar");
const caminho =
  args.find((a) => !a.startsWith("--")) ||
  path.join(__dirname, "..", "dados.json");

if (!fs.existsSync(caminho)) {
  console.error("Arquivo não encontrado:", caminho);
  process.exit(1);
}

console.log("Banco:", ARQ_BANCO);

if (!bancoVazio() && !forcar) {
  console.log("O banco já tem dados. Use --forcar para sobrescrever.");
  process.exit(0);
}

if (forcar) {
  ["projetos", "habilidades", "estatisticas", "tecnologias", "formacao", "experiencias", "perfil"]
    .forEach((t) => db.exec(`DELETE FROM ${t}`));
  console.log("Tabelas limpas.");
}

importarJson(caminho);
const d = lerTudo();

console.log("\n=== Importado com sucesso ===");
console.log("Nome:            ", d.nome);
console.log("Cargo:           ", d.cargo);
console.log("Experiências:    ", d.experiencias.length);
console.log("Formação:        ", d.formacao.length);
console.log("Extracurricular: ", d.extracurricular.length);
console.log("Tecnologias:     ", d.tecnologias.length);
console.log("Estatísticas:    ", d.estatisticas.length);
console.log("Atuação:         ", d.atuacao.length);
console.log("Comportamental:  ", d.comportamental.length);
console.log("Proficiência:    ", d.proficiencia.length);
console.log("Projetos:        ", d.projetos.length);
