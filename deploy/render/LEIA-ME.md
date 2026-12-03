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

## O que o Render NÃO faz no plano Free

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

## Como publicar uma alteração de conteúdo (plano Free)

Como não há disco, o banco é recriado a cada boot a partir de **um arquivo do
repositório**: `deploy/render/dados.json`.

```
Editar deploy/render/dados.json  →  git commit  →  git push  →  Render refaz o deploy
```

O `render.yaml` já aponta a variável `DADOS_JSON` para esse arquivo. Sem ela, o
Render usaria o `dados.json` da raiz — que tem seus contatos reais e está num
repositório público.

### Por que existe um segundo dados.json

| Arquivo | Onde é usado | Contatos |
|---|---|---|
| `dados.json` (raiz) | iMac, v2, produção local | **reais** |
| `deploy/render/dados.json` | só o Render | **placeholders** |

O da raiz continua sendo o seu. O do Render é uma cópia com
`seu-email@exemplo.com` e `(11) 99999-9999` no lugar dos seus dados.

### Para publicar seu conteúdo de verdade no Render

Troque os três campos no `deploy/render/dados.json`:

```json
"email": "seu-email@exemplo.com",
"telefoneLink": "5511999999999",
"telefoneExibicao": "(11) 99999-9999"
```

E faça commit. O repositório é público — os valores ficarão visíveis no GitHub.

---

## Passo a passo — plano Free

### 1. Criar o serviço pelo Blueprint

1. No painel do Render: **New → Blueprint**
2. Selecione o repositório `asasgil22/curriculo-2027`
3. O Render encontra `deploy/render/render.yaml` e mostra o serviço `curriculo-2027`
4. Clique em **Apply**

> Se o Render não achar o `render.yaml` (por estar numa subpasta), use
> **New → Web Service** e preencha à mão com os valores da tabela abaixo.

### 2. Preencher os dois segredos

Em **Environment**, as duas variáveis marcadas com `sync: false` aparecem
vazias — você preenche no painel e elas **não vão para o Git**:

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

Deve responder algo como:

```json
{ "status": "ok", "banco": "sqlite", "persistente": false }
```

`persistente: false` é o esperado no plano Free — é o aviso de que o banco
não sobrevive.

---

## Passo a passo — plano Starter (painel funcionando de verdade)

### 1. Trocar o plano

No `render.yaml`, mude:

```yaml
plan: free          →  plan: starter
```

### 2. Ligar o disco persistente

Descomente o bloco no fim do arquivo:

```yaml
disk:
  name: curriculo-dados
  mountPath: /var/data
  sizeGB: 1
```

### 3. Apontar o banco e os uploads para o disco

Descomente também, em `envVars`:

```yaml
- key: DATA_DIR
  value: /var/data
```

E remova a variável `RENDER_READONLY` (o modo leitura deixa de fazer sentido).

> **Atenção aos uploads:** a foto de perfil vai para `public/uploads/`, que
> fica no sistema de arquivos efêmero. Num plano com disco, ela também
> precisaria ser gravada em `/var/data`. Isso exigiria um ajuste no `app.js`
> (variável de ambiente para o diretório de uploads). Me avise que eu preparo.

### 4. Deploy e conferência

```
https://curriculo-2027.onrender.com/health
→ { "status": "ok", "banco": "sqlite", "persistente": true }
```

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
| Region | Oregon (US West) |
| Node Version | 22.23.5 |

---

## Variáveis de ambiente

| Nome | Valor | Obrigatória |
|---|---|---|
| `NODE_VERSION` | `22.23.5` | ✅ |
| `ADMIN_USER` | `admin` | — (padrão `admin`) |
| `ADMIN_PASS` | *(você define no painel)* | ✅ **sem ela o login fica fechado (503)** |
| `SESSION_SECRET` | *(64 hex, você define)* | ✅ recomendada |
| `RENDER_READONLY` | `true` (Free) | — só informativa |
| `DADOS_JSON` | `./deploy/render/dados.json` | ✅ no Free |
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
