# Deploy no Render — Currículo 2027

> ⚠️ **Esta pasta é só para o Render.**
> Nada aqui é usado pelo servidor do iMac (v2, porta 3020) nem pela produção (3003).
> O app do dia a dia é o `app.js` da raiz. Este material é separado de propósito,
> para não mexer na estrutura que já está funcionando.

---

## Arquivos desta pasta

| Arquivo | Para que serve |
|---|---|
| `render.yaml` (raiz) | **o que o Render lê** — hoje é a variante Free |
| `render-starter.yaml` (raiz) | variante com disco (Starter), pronta para trocar |
| `render.yaml` | Cópia de referência (o Render lê a da **raiz** do repositório) |
| `LEIA-ME.md` | Este guia |
| `DOMINIO-netgil.md` | como apontar `netgil.com.br` para o Render |
| `app.js.original` | Cópia do `app.js` antes do ajuste do Render (referência/rollback) |
| `dados.json` | **Conteúdo do site no Render** — é este arquivo que você edita para publicar |

---

## Correções aplicadas em 04/12/2026 (foto, projetos e login)

| Sintoma | Causa | O que foi feito |
|---|---|---|
| Foto de perfil some depois do deploy | a foto morava em `public/uploads`, que não vai para o Git; o banco no Free nasce vazio | foto padrão versionada em `public/img/perfil.jpeg`; upload do painel grava em `public/img`; se o arquivo sumir, a página volta para `/img/perfil.jpeg` em vez de imagem quebrada |
| Últimos projetos sem link / com IP da rede | `dados.json` guardava `http://192.168.1.195:3000` (endereço do Mac), inútil na internet | marcadores `{{DEMO_SUECA}}`, `{{DEMO_ARENA}}`, `{{DEMO_IPTV}}` substituídos pelas variáveis de ambiente de mesmo nome; sem a variável o botão "Abrir projeto" não aparece |
| Login não fixa usuário/senha | `render.yaml` mandava `ADMIN_USER=admin` e `ADMIN_PASS` vazio → o app desativava o login | o app tem credencial padrão `asasgil` / `asas18` (ADMIN_USER/ADMIN_PASS do Render, quando existirem, mandam); comparação com `trim()` no usuário |
| "semente alterada" a cada boot | no Free o banco nasce vazio e o hash da semente nunca batia | sem `DATA_DIR` o app importa o `dados.json` uma vez e não fica reimportando |

Para trocar a senha: Environment → `ADMIN_PASS`. Para os projetos: Environment →
`DEMO_SUECA`, `DEMO_ARENA`, `DEMO_IPTV` (URL pública de cada um).

---

## Plano usado hoje: **Free**

O `render.yaml` da raiz está configurado para o plano gratuito. A variante paga
está em `render-starter.yaml`, para trocar quando quiser.

## Plano Starter com disco ($7/mês) — quando você quiser migrar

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

## Plano gratuito (Free) — o mais simples

Se você quer ficar no Free, use o arquivo **`render-free.yaml`** da raiz.

> O Render só procura `render.yaml`. Para usar a variante Free, ou renomeie
> `render-free.yaml` → `render.yaml`, ou crie o serviço pelo painel e escolha
> **Free** em Instance Type.

### O que funciona no Free

| | |
|---|---|
| ✅ Site público completo | conteúdo vem do `dados.json` |
| ✅ Logos e imagens | estão em `public/`, versionadas no Git |
| ✅ `/health` | monitoramento |
| ✅ Login do `/admin` | entra e edita |
| ❌ O que salvar no `/admin` | **some** no próximo deploy ou spin-down |
| ❌ Foto de perfil enviada | **some** |
| ❌ Site sempre no ar | dorme após ~15 min sem acesso |

### Como publicar conteúdo no Free

Edite `deploy/render/dados.json`, faça commit e push. O app reaplica o conteúdo
no boot (o hash em `_semente` garante que só reaplica quando o arquivo mudou):

```
[db] semente alterada: conteúdo de dados.json reaplicado.
```

### Quando migrar para o Starter

Quando o painel `/admin` precisar valer de verdade, ou quando o site não puder
dormir. Aí é só trocar `plan: free` → `plan: starter` e descomentar o bloco
`disk:`.

---

## Passo a passo — criar o serviço pelo Blueprint

O `render.yaml` está **na raiz do repositório** (é onde o Render procura) e
também em `deploy/render/render.yaml`, como referência. Os dois são idênticos.

### 1. Criar pelo Blueprint

1. Painel do Render: **New → Blueprint**
2. Selecione `asasgil22/curriculo-2027`
3. O Render encontra `render.yaml` e mostra o serviço `curriculo-2027`
4. Clique em **Apply**

Isso já cria: plano Starter, disco de 1 GB em `/var/data`, health check,
build, start e as variáveis de ambiente.

### 2. Preencher os dois segredos

Em **Environment**, as variáveis com `sync: false` aparecem vazias:

```
ADMIN_PASS     = a senha que você quiser
SESSION_SECRET = node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

> ⚠️ **Environment Variables, não Secret Files.** Secret Files cria um arquivo
> em `/etc/secrets/`; o app lê `process.env`, então não enxerga nada de lá.

### 3. Conferir

```
https://curriculo-2027.onrender.com/health
```

```json
{ "status": "ok", "banco": "sqlite", "persistente": true }
```

### 4. Se o serviço já existe (criado à mão)

O Blueprint **não altera** um serviço existente — ele cria outro. Duas opções:

**A) Recomeçar pelo Blueprint** (recomendado): apague o serviço antigo
(Settings → Delete Web Service), depois New → Blueprint.

**B) Ajustar o serviço atual à mão**, em **Settings**:

| Campo | Valor |
|---|---|
| Instance Type | **Starter** |
| Disks → Add Disk | name `curriculo-dados`, mount `/var/data`, 1 GB |

E em **Environment**, adicionar:

```
ADMIN_USER     = admin
ADMIN_PASS     = <sua senha>        ← em Environment Variables
SESSION_SECRET = <64 caracteres>
DATA_DIR       = /var/data
UPLOADS_DIR    = /var/data/uploads
DADOS_JSON     = ./deploy/render/dados.json
```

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
