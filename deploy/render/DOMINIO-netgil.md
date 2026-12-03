# Apontar netgil.com.br para o Render

> Situação em 03/12/2026: `netgil.com.br` está **estacionado** (parked) no
> Hostinger — a página que abre hoje é "Parked Domain name on Hostinger DNS
> system". O DNS é do **Cloudflare** (`ben` e `colette.ns.cloudflare.com`).
> Não há site real ali, então dá para apontar sem perder nada.

---

## Como o caminho funciona

```
visitante → Cloudflare (DNS) → Render → seu app Node
```

O Render precisa **saber** que o domínio é dele (para emitir o certificado
HTTPS), e o Cloudflare precisa **apontar** para o Render.

---

## Passo 1 — adicionar o domínio no Render

No painel do Render, serviço `curriculo-2027`:

1. Aba **Settings**
2. Role até **Custom Domains**
3. **Add Custom Domain**
4. Digite `netgil.com.br` → **Save**
5. Repita e adicione `www.netgil.com.br`

O Render vai mostrar o valor que você precisa colocar no DNS. Ele é um destes:

| O que o Render pedir | Você cria no Cloudflare |
|---|---|
| um registro `A` com IP | `A` → nome `@` → IP que ele mostrar |
| um `CNAME` | `CNAME` → nome `@` → o alvo que ele mostrar |

> Ape a tela do Render quando ele mostrar o valor — cada serviço recebe um
> alvo próprio, não dá para adivinhar.

---

## Passo 2 — configurar no Cloudflare

Entre em **dash.cloudflare.com** → domínio `netgil.com.br` → **DNS → Records**.

### 2a. Apagar o que aponta para o Hostinger

Procure e **delete** os registros atuais que levam ao estacionamento:

| Tipo | Nome | Conteúdo provável |
|---|---|---|
| `A` | `@` | IP do Hostinger |
| `CNAME` | `www` | algo do Hostinger |
| `A`/`CNAME` | `@` | qualquer apontamento antigo |

**Não apague** os registros de **MX** (`route1.mx.cloudflare.net` etc.) nem os
`TXT` de verificação — eles são de e-mail e de posse do domínio.

### 2b. Criar os registros novos

**Para o domínio raiz (`netgil.com.br`):**

| Campo | Valor |
|---|---|
| Type | `A` (ou `CNAME`, se o Render pedir) |
| Name | `@` |
| Content | o valor que o Render mostrou |
| Proxy status | **DNS only** (nuvem cinza) ⚠️ |
| TTL | Auto |

**Para `www`:**

| Campo | Valor |
|---|---|
| Type | `CNAME` |
| Name | `www` |
| Content | `curriculo-2027.onrender.com` |
| Proxy status | **DNS only** (nuvem cinza) ⚠️ |
| TTL | Auto |

### Por que "DNS only" e não "Proxied"

Com a nuvem laranja, o Cloudflare fica na frente e o Render não consegue
validar o certificado do domínio. O resultado é erro de SSL.

Você **pode** ligar o proxy depois que o Render emitir o certificado (leva
alguns minutos). Aí configure em **SSL/TLS → Overview** o modo **Full (strict)**.
Se der erro, volte para DNS only.

---

## Passo 3 — esperar a verificação

No Render, em **Custom Domains**, cada domínio passa por:

1. **Waiting for DNS** — o Render está procurando o registro
2. **Certificate issued** — pronto, HTTPS funcionando

Costuma levar de 1 a 15 minutos. O Cloudflare propaga rápido.

---

## Passo 4 — conferir

```bash
curl -sI https://netgil.com.br/health | head -3
```

Deve responder `HTTP/2 200` com `x-render-origin-server`.

E no navegador: `https://netgil.com.br` deve abrir o currículo com o cadeado.

---

## Se algo der errado

| Sintoma | Causa | Solução |
|---|---|---|
| "Waiting for DNS" por mais de 1h | registro não existe ou nome errado | confira no Cloudflare se o Name é `@` e o Type bate com o que o Render pediu |
| Erro 525/526 de SSL | proxy laranja ligado antes do certificado | mude para **DNS only** (nuvem cinza) |
| Render mostra "domain in use" | o domínio está em outro serviço Render | remova de lá primeiro |
| Cloudflare mostra "too many redirects" | modo SSL errado | SSL/TLS → **Full (strict)** |
| Site abre mas sem CSS | cache do Cloudflare | **Caching → Purge Everything** |

---

## Detalhes do domínio (verificados hoje)

| | |
|---|---|
| Registrador | (o painel onde você paga — não é o Cloudflare) |
| Nameservers | `ben.ns.cloudflare.com`, `colette.ns.cloudflare.com` |
| E-mail | Cloudflare Email Routing (`route1/2/3.mx.cloudflare.net`) |
| Estado atual | estacionado no Hostinger |
| Registros IPv6 | `2606:4700:3037::ac43:a50e` (do Cloudflare) |

⚠️ Ao mexer no DNS, **não toque nos MX** — são eles que fazem o e-mail do
domínio funcionar.
