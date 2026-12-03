# Deploy no Render — Currículo 2027

> ⚠️ **Esta pasta é só para o Render.**
> Nada aqui é usado pelo servidor do iMac (v2, porta 3020) nem pela produção (3003).
> O app do dia a dia é o `app.js` da raiz. Este material é separado de propósito,
> para não mexer na estrutura que já está funcionando.

---

## Arquivos desta pasta

| Arquivo | Para que serve |
|---|---|
| `render.yaml` | Infraestrutura como código: o Render lê e cria o serviço sozinho |
| `LEIA-ME.md` | Este guia |
| `app.js.original` | Cópia do `app.js` antes do ajuste do Render (referência/rollback) |
| `dados.json` | **Conteúdo do site no Render** — é este arquivo que você edita para publicar |

---

## Plano usado: Starter com disco ($7/mês)

Com disco persistente o painel `/admin` funciona de verdade: o que você salvar
fica salvo, mesmo depois de um deploy ou reinício.

O aviso da própria plataforma:

> *Free instances spin down after periods of inactivity. They do not support
> SSH access, scaling, one-off jobs, **or persistent disks**.*

Traduzindo para o seu projeto:

| Item | Plano Free | Plano Starter (~$7/mês) |
|---|---|---|
| Site público abre | ✅ | ✅ |
| `/admin` abre | ✅ | ✅ |
| Edições do `/admin` sobrevivem | ❌ **somem** | ✅ |
| Foto de perfil enviada | ❌ **some** | ✅ |
| Instância dorme por inatividade | ❌ dorme (30s p/ acordar) | ✅ não dorme |

**Consequência prática:** no Free, o site é uma vitrine pública de **leitura**.
Para mudar o conteúdo de forma permanente, edite `dados.json` e faça commit —
o Render refaz o deploy e o banco é semeado de novo.

---

## Verificar a preparação antes do deploy

Rode este script **no seu computador**, antes de mexer no painel:

```bash
npm run render:preparar          # só verifica e mostra o relatório
npm run render:preparar:aplicar  # corrige o que for seguro
```

Ele confere:

| Item | O que olha |
|---|---|
| Node | `.node-version` fixado em 22.23.5 |
| better-sqlite3 | versão que compila no Node do Render |
| Arquivos | `render.yaml`, `dados.json`, este guia |
| render.yaml | plano, build, start, health check, disco, segredos |
| Projeto | `/health`, `DATA_DIR`, `UPLOADS_DIR`, `DADOS_JSON` |

E no fim **gera um `SESSION_SECRET` novo**, pronto para colar no painel.

O `--aplicar` só toca em `.node-version` e `package.json`. Nunca escreve em
`app.js`, `views/` ou `db/`.

---

## Passo a passo — plano Starter com disco (recomendado)

O `render.yaml` já está configurado assim: **plan: starter** + disco de 1 GB
montado em `/var/data`. Com isso o painel `/admin` funciona de verdade.

### 1. Criar o serviço pelo Blueprint

1. No painel do Render: **New → Blueprint**
2. Selecione o repositório `asasgil22/curriculo-2027`
3. O Render encontra `deploy/render/render.yaml` e mostra o serviço `curriculo-2027`
4. Clique em **Apply**

> Se o Render não achar o `render.yaml` (por estar numa subpasta), use
> **New → Web Service** e preencha à mão com os valores da tabela abaixo —
> e crie o disco em **Settings → Disks**.

### 2. Preencher os dois segredos

Em **Environment**, as variáveis com `sync: false` aparecem vazias:

```
ADMIN_PASS     = a senha que você quiser para o painel
SESSION_SECRET = (gere com o comando abaixo)
```

Gerar o `SESSION_SECRET` (64 caracteres hex):

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### 3. Deploy

Clique em **Deploy**. O build roda `npm install` e o start roda `npm run start`.

### 4. Conferir

```
https://curriculo-2027.onrender.com/health
```

Deve responder:

```json
{ "status": "ok", "banco": "sqlite", "persistente": true }
```

`persistente: true` confirma que o banco está no disco.

### 5. Conferir que persiste

1. Entre em `/admin` e altere algo (ex.: mude o cargo)
2. Salve
3. Faça um **Manual Deploy → Deploy latest commit** no Render
4. Volte ao site: **a alteração deve continuar lá**

Se sumir, o disco não está montado — veja em **Settings → Disks**.

---

## Como o disco é usado

| Caminho no Render | O que guarda |
|---|---|
| `/var/data/curriculo.db` | banco SQLite (todo o conteúdo) |
| `/var/data/uploads/` | foto de perfil enviada pelo painel |

Esses dois caminhos vêm das variáveis `DATA_DIR` e `UPLOADS_DIR` no
`render.yaml`. O `app.js` serve `/uploads` a partir do disco quando
`UPLOADS_DIR` está definido.

**Na primeira execução** o disco está vazio, então o banco é criado a partir de
`deploy/render/dados.json`. Depois disso, o painel manda — esse arquivo só é
lido de novo se o banco for apagado.

---

## Se um dia voltar ao plano Free

O Free **não tem disco**. Para voltar:

1. No `render.yaml`: `plan: starter` → `plan: free`
2. Remova o bloco `disk:` inteiro
3. Remova `DATA_DIR` e `UPLOADS_DIR`
4. Acrescente de volta:

```yaml
- key: RENDER_READONLY
  value: "true"
```

Aí o ciclo vira: editar `deploy/render/dados.json` → commit → push → deploy.
O painel `/admin` abre, mas o que você salvar por ele pode sumir.

---

## Publicando uma alteração de conteúdo no plano Starter

**Pelo painel:** entre em `/admin`, edite, salve. Fica salvo no disco. É o jeito
normal.

**Pelo `dados.json` (funciona também):** edite `deploy/render/dados.json` e faça
commit. Na próxima execução o app compara o hash do arquivo com o da última
importação e, se mudou, **reaplica o conteúdo no banco**. Você vê no log:

```
[db] semente alterada: conteúdo de dados.json reaplicado.
```

> ⚠️ Reaplicar **sobrescreve** o que foi editado pelo painel. Use o `dados.json`
> como fonte quando quiser empurrar uma versão do repositório por cima.

---

## O que conferir quando algo não aparece

| Sintoma | Causa provável |
|---|---|
| Logos/imagens não aparecem | o `dados.json` do commit não tem `logo` preenchido |
| Alteração no `dados.json` não chegou | o banco já existia e a semente não mudou |
| `/admin` diz "Login não configurado" | falta `ADMIN_PASS` em Environment |
| `/admin` diz "usuário ou senha incorretos" | `ADMIN_USER` diferente de `admin` |
| Mudança de código não apareceu | o deploy não rodou o commit novo |

---

## Valores de referência do serviço

| Campo do painel | Valor |
|---|---|
| Source Code | `asasgil22/curriculo-2027` |
| Name | `curriculo-2027` |
| Language / Runtime | Node |
| Branch | `main` |
| Root Directory | *(vazio)* |
| Build Command | `npm install` |
| Start Command | `npm run start` |
| Health Check Path | `/health` |
| Plan | Starter (0.5 CPU / 512 MB) |
| Disk | 1 GB em `/var/data` |
| Region | Oregon (US West) |
| Node Version | 22.23.5 |

---

## Onde fica o SESSION_SECRET

Ele **não existe pronto em lugar nenhum** — você gera. São 64 caracteres
aleatórios que assinam o cookie de login. Qualquer valor serve; o importante é
ser longo e secreto.

**Gerar com o script:**

```bash
npm run render:preparar
```

Ele imprime o valor pronto para colar. Ou direto:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

**Onde colar:** painel do Render → seu serviço → aba **Environment** →
**Add Environment Variable** → Key `SESSION_SECRET`, Value o valor gerado →
**Save Changes** (o serviço reinicia sozinho).

> Se trocar o valor depois, todos os logins abertos caem — é só entrar de novo.

---

## Imagens e logos

As logos dos projetos ficam em `public/img/projetos/` e **vão no repositório**
(estão versionadas no Git). O que precisa acontecer para elas aparecerem é a
referência no conteúdo:

| Campo no `dados.json` | Valor |
|---|---|
| `projetos[].logo` | `/img/projetos/sueca.svg`, etc. |
| `projetos[].cor` | cor de destaque do card |
| `fotoUrl` | `/uploads/perfil.png` ou `""` |

Se `logo` estiver vazio, o card mostra só um ícone genérico — foi o que
aconteceu no primeiro deploy.

**A foto de perfil é diferente:** ela fica em `public/uploads/`, que está no
`.gitignore` e **não vai para o Git**. Com disco persistente, envie pelo painel
`/admin` e ela fica salva em `/var/data/uploads/`.

---

## Variáveis de ambiente

| Nome | Valor | Obrigatória |
|---|---|---|
| `NODE_VERSION` | `22.23.5` | ✅ |
| `ADMIN_USER` | `admin` | — (padrão `admin`) |
| `ADMIN_PASS` | *(você define no painel)* | ✅ **sem ela o login fica fechado (503)** |
| `SESSION_SECRET` | *(64 hex, você define)* | ✅ recomendada |
| `DATA_DIR` | `/var/data` | ✅ com disco |
| `UPLOADS_DIR` | `/var/data/uploads` | ✅ com disco |
| `DADOS_JSON` | `./deploy/render/dados.json` | ✅ só na 1ª execução |
| `RENDER_READONLY` | `true` | só no plano Free |
| `DATA_DIR` | `/var/data` | só no plano com disco |

---

## Se o build falhar

O suspeito número um é o **`better-sqlite3`**, que é um módulo nativo
(compilado em C++). Procure no log do deploy por `node-gyp` ou `prebuild`.

Se aparecer, tente no `render.yaml`:

```yaml
buildCommand: npm install --build-from-source
```

É mais lento (uns 3 minutos), mas compila na máquina do Render em vez de
baixar binário pronto.

---

## Rollback

Para desfazer o ajuste do `app.js` feito para o Render:

```bash
cp deploy/render/app.js.original app.js
```

O ajuste foi só: variável `MODO_LEITURA`, o campo `persistente` no `/health`
e o `modoLeitura` passado para a view do admin. Nada mais mudou.
