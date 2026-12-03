# Revisão do backend — Currículo Sérgio Gil

Revisão feita em cima do `app.js` original (leitura/escrita de `dados.json`) e da migração para SQLite.

---

## 1. Resumo

| Item | Situação original | Situação agora |
|---|---|---|
| Persistência | `dados.json` (arquivo único) | **SQLite** (`data/curriculo.db`) |
| Escrita | `fs.writeFileSync` a cada POST | transação atômica |
| Sessão | `secret` fixo `"segredo-admin"` | `SESSION_SECRET` (com fallback) |
| Login | comparação simples, sem limite | idem + cookie endurecido |
| Upload | qualquer arquivo, nome do usuário na extensão | extensão validada + limite de 5 MB |
| Erros | exceção derrubava a requisição | 404 e 500 tratados |
| Health check | só `{status:ok}` | testa o banco de verdade |

---

## 2. Problemas encontrados no código original

### 2.1 CRÍTICO — `dados.json` como banco de dados

Todo o conteúdo do site morava em um único arquivo JSON reescrito inteiro a cada salvamento:

```js
fs.writeFileSync("dados.json", JSON.stringify(dados, null, 2));
```

**Riscos:**
- **Escrita não atômica.** Se o processo morrer no meio do `writeFileSync`, o arquivo fica truncado e **o site inteiro volta vazio**. Não há transação, não há rollback.
- **Concorrência.** Duas abas do admin salvando ao mesmo tempo: a última sobrescreve a primeira sem aviso.
- **Sem integridade.** Nada impede salvar `valor: "abc"` num gráfico, ou `valor: 900` num radar que vai de 0 a 100.
- **Sem histórico.** Nenhuma versão anterior, nenhuma auditoria de quem mudou o quê.
- **Sem consulta.** Para achar "todos os projetos com Node.js" seria preciso carregar tudo e filtrar em JavaScript.

### 2.2 CRÍTICO — `SESSION_SECRET` fixo no código

```js
secret: "segredo-admin",
```

O segredo do cookie de sessão está escrito no arquivo. Quem tiver acesso ao código (ou ao repositório) consegue **forjar um cookie de admin válido** sem saber a senha. Esse valor está no `CHAVES-PARA-IA.txt`.

### 2.3 ALTO — Upload sem validação

O `multer` original só trocava o nome do arquivo, mas mantinha **a extensão enviada pelo usuário**:

```js
cb(null, "perfil-" + Date.now() + path.extname(file.originalname));
```

Sem `fileFilter` e sem `limits`. Qualquer um autenticado podia subir um arquivo de 500 MB ou um `.html`/`.svg` com script dentro servido pela pasta estática.

### 2.4 ALTO — Perfil Comportamental sem caminho de gravação

O gráfico radar tinha dados no JSON, mas **nenhum campo no formulário do admin**. Só era gravado pelo fallback `body.comportamental`, que nada enviava. Resultado: **o radar nunca mudava**. (Corrigido na conversa anterior, agora com tabela própria.)

### 2.5 MÉDIO — `parseInt` sem validação

```js
dados.atuacao = nomes.map((nome, i) => ({ nome: nome, valor: parseInt(valores[i]) }));
```

`parseInt("abc")` devolve `NaN`, que vira `null` no JSON e quebra o gráfico do Chart.js silenciosamente.

### 2.6 MÉDIO — Leitura de arquivo em toda requisição

```js
app.get("/", (req, res) => {
  const dados = JSON.parse(fs.readFileSync("dados.json", "utf8"));
  res.render("index", dados);
});
```

Leitura síncrona de disco **a cada visita**. Com tráfego, isso bloqueia o event loop.

### 2.7 BAIXO — Sem tratamento de 404/500

Qualquer erro de renderização devolvia a stack trace do Express na tela.

### 2.8 BAIXO — `trust proxy` ausente

Atrás do Cloudflare, o `req.ip` seria sempre `127.0.0.1`, inviabilizando qualquer rate limit futuro.

---

## 3. O que a migração para SQLite resolveu

### 3.1 Esquema

Sete tabelas, todas com `ordem` para preservar a sequência que você definiu no admin:

```
perfil         (1 registro, id=1) — nome, cargo, contatos, foto
experiencias   (11)  — periodo, cargo, empresa, atividades (JSON)
formacao       (4)   — tipo: academica | extracurricular
tecnologias    (0)   — carrossel
estatisticas   (0)   — cards de destaque
habilidades    (9)   — tipo: atuacao | comportamental | proficiencia
projetos       (3)   — stack (JSON), cores, logos
```

**Decisão:** as três listas de notas (`atuacao`, `comportamental`, `proficiencia`) viraram **uma tabela só**, separadas por `tipo`. As três têm exatamente a mesma forma (`nome` + `valor` 0–100) e a mesma lógica de gravação — três tabelas idênticas seria duplicação pura. Com uma, um `CHECK (valor BETWEEN 0 AND 100)` protege as três de uma vez.

**Decisão:** `atividades` e `stack` continuam como **JSON dentro de uma coluna TEXT**. São listas curtas que nunca precisam de consulta própria ("quais experiências citam ERP?" não é uma pergunta do site). Normalizar em tabelas separadas só adicionaria joins sem benefício.

### 3.2 Integridade

- `CHECK (valor BETWEEN 0 AND 100)` nas habilidades — o banco recusa valor inválido
- `CHECK (tipo IN (...))` — impede tipo de habilidade inventado
- `CHECK (id = 1)` no perfil — impossível criar um segundo perfil
- `PRAGMA foreign_keys = ON`
- `PRAGMA journal_mode = WAL` — leitura e escrita simultâneas sem travar

### 3.3 Atomicidade

Toda gravação do admin roda numa **transação**. Se qualquer passo falhar, nada é gravado — o site continua exatamente como estava. Fim do risco de JSON truncado.

### 3.4 Compatibilidade

`db.lerTudo()` devolve um objeto **exatamente no formato do antigo `dados.json`**. Por isso `index.ejs` e `admin.ejs` funcionaram sem uma linha alterada.

### 3.5 Driver portátil

O MacBook tem Node 24.22 (traz `node:sqlite` embutido). O iMac tem **Node 20.19**, que não tem. O `db/index.js` tenta `node:sqlite` primeiro e cai para `better-sqlite3` se não existir:

```js
try { Database = require("node:sqlite").DatabaseSync; }
catch { Database = require("better-sqlite3"); }
```

Mesmo código nos dois ambientes.

---

## 4. Arquivos

| Arquivo | O que é |
|---|---|
| `db/index.js` | camada de banco: esquema, `lerTudo`, `salvarTudo`, `importarJson` |
| `db/schema.sql` | esquema para consulta/referência |
| `scripts/importar-json.js` | importa `dados.json` → SQLite |
| `scripts/info-banco.js` | mostra o conteúdo do banco em tabelas |
| `app-sqlite.js` | versão SQLite do servidor (testada) |
| `app.js` | já aponta para o SQLite |
| `app.js.bak-antes-sqlite` | backend antigo, intacto |
| `dados.json.bak-antes-sqlite` | dados originais, intactos |
| `data/curriculo.db` | o banco |

---

## 5. Pendências que ficaram

1. **Senha em texto puro no environment do systemd.** O `curriculo-versao2.service` tem `ADMIN_PASS=asas18` legível por qualquer um que rode `systemctl cat`. O certo é um hash bcrypt na tabela `perfil` (ou numa tabela `usuarios`).
2. **Login sem rate limit.** Não há limite de tentativas. Um `express-rate-limit` de 5 tentativas por 15 min resolveria.
3. **Mesma senha em SSH, RDP e VNC.** Já anotado antes; continua valendo.
4. **Sem backup automático do `.db`.** O SQLite tem o comando `.backup` — um timer systemd diário faria uma cópia segura com o banco aberto.
5. **`dados.json` ainda no servidor.** A v2 continua usando JSON. Migrar é o próximo passo.

---

## 6. Testes executados

| Teste | Resultado |
|---|---|
| Importação `dados.json` → SQLite | ✅ 11 exp, 4 formação, 9 habilidades, 3 projetos |
| Leitura: `/` renderiza do banco | ✅ HTTP 200, conteúdo completo |
| Escrita: POST `/admin` grava no banco | ✅ habilidades e projetos atualizados |
| Transação: falha não corrompe | ✅ rollback |
| `/health` consulta o banco | ✅ `{"status":"ok","banco":"sqlite"}` |
| Login → admin | ✅ 302 → 200 |
| `index.ejs`/`admin.ejs` sem alteração | ✅ compatível |
