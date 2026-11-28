# 5e Manager — Server in Docker (docker compose)

> ⚠️ **Non modificare i file tracciati** (`docker-compose*.yml`, `Dockerfile`):
> le personalizzazioni vanno in `docker/.env` (non tracciato). Se li modifichi, `git pull` va in conflitto:
> backup (`cp file /tmp/`) + `git checkout -- <path>` + `git pull`.
> Nota: se crei/modifichi `docker/.env` con `sudo` resta di root (permessi 600/root) → per modificarlo usa di nuovo `sudo`
> (es. `sudo sh -c "echo 'DND5E_LAN_IP=192.168.1.36' >> docker/.env"`). In `/opt/5emanager` usa sempre `sudo`.


Il server (web app + WebSocket multiplayer + pannello `/admin` + account con **libreria schede
sincronizzata** e **campagne salvate su disco**) gira in un container. I dati persistono nel
volume `docker/data` (campagne, account, schede degli utenti).

## 1) LAN / HTTP (rete locale, test, VPS senza dominio)

### Immagine ufficiale su GHCR (consigliato) — update senza build

A ogni release viene publicada **`ghcr.io/tecmat/5emanager-server:<versione>`** (e il tag `latest`):

```bash
docker compose pull && docker compose up -d      # dalla root del clone (docker-compose.yml)
# oppure: cd docker && docker compose pull && docker compose up -d
```

**Questo è il comando di update: non serve `git pull`** — il compose usa il tag `latest` di GHCR
(o una versione fissa via `DND5E_SERVER_TAG` in `.env`, es. `DND5E_SERVER_TAG=0.2.0`):
`docker compose pull` scarica la nuova immagine e `up -d` la riavvia. `git pull` + `--build` servono
solo se modifichi tu il codice sorgente.

L'immagine è pubblica: niente `docker login`, niente build locale. Però: `docker compose up -d --build`
ricompila dal sorgente locale (utile se modifichi il codice).

### Dalla root del repo clonato (es. `/opt/5emanager`) — build locale

Se non vuoi usare GHCR, c'è un **`docker-compose.yml` anche alla root del repo** (`context: .`):

```bash
cd /opt/5emanager
docker compose up -d --build     # builda l'immagine dal sorgente locale
```

> Se vedi `pull access denied ... repository does not exist`, stai usando `up -d` senza `--build`
> con un'immagine GHCR non scaricata: usa `docker compose pull && docker compose up -d` (GHCR)
> oppure `docker compose up -d --build` (build locale).

### Dalla cartella `docker/`

Il template **`docker/.env.example`** va copiato in `docker/.env` (che **non** è tracciato: i propri
secret restano solo in locale sul server, nessun conflitto ai `git pull`):

```bash
cd docker
cp .env.example .env        # in LAN puoi anche saltarlo: i default vanno bene
docker compose pull && docker compose up -d    # immagine ufficiale GHCR (default)
docker compose up -d --build                    # oppure build dal sorgente locale
```

(se vuoi modificarlo: `PORT`, `DND5E_ADMIN_TOKEN`)

- Web app: `http://<ip-server>:3001`
- Multiplayer (dalle app): `ws://<ip-server>:3001` — le app lo trovano da sole con "🔍 Scansiona rete"
- Pannello admin: `http://<ip-server>:3001/admin` — **non pubblico**: con `DND5E_REQUIRE_AUTH=true` serve
  il login come account admin (senza sessione → redirect a `/login`, account non-admin → 403)
- Dati persistenti: `docker/data/`

## 2) HTTPS su Internet — con il proprio reverse proxy (a scelta)

Il progetto **non include più nginx**: il server gira solo sulla porta `3001` e va esposto
su Internet con il reverse proxy e il servizio HTTPS scelto (Caddy, Traefik, nginx, HAProxy,
Cloudflare Tunnel, ecc.). Requisiti minimi del proxy:

- **TLS** con certificato valido (es. Let's Encrypt) e redirect da http a https
- **WebSocket upgrade**: passare gli header `Upgrade`/`Connection` (la web app passa a `wss://` in automatico)
- passare `Host` e `X-Forwarded-Proto: https`
- timeout di lettura alto (le sessioni WS del multiplayer restano aperte a lungo)

Sicurezza già attiva lato server (non serve configurare nulla, ma il proxy deve passare gli header sopra):
- cookie di sessione `HttpOnly; SameSite=Lax` + **`Secure`** e header **HSTS** automatici quando il server
  vede `X-Forwarded-Proto: https`; header di sicurezza (`nosniff`, anti-clickjacking, CSP, `Referrer-Policy`)
  su tutte le risposte;
- controllo **Origin** sugli upgrade WebSocket: se il proxy non passa `Host` intatto, imposta anche
  `DND5E_RP_ORIGIN` (vedi sotto) altrimenti il browser viene rifiutato con 403;
- primo avvio con zero account: `/` redirecta a `/setup` (creazione primo admin, protetta dal token admin
  generato da Docker); login pagina `/login` per gli altri (login/setup/invite/admin con lo stesso tema D&D
  dell'app); una volta loggati la webapp non chiede più user/password (sessione cookie), `/login` redirecta
  all'app, dopo il logout si torna automaticamente a `/login`, e su Home non mostra "Connetti online"
  se sei già dentro una campagna;
- `/admin` non è mai pubblica: con `DND5E_REQUIRE_AUTH=true` senza sessione → redirect a `/login`,
  account non-admin → 403, solo account admin vedono il pannello (stesso gate su `adminAuth` WS e su
  `POST /api/update/apply`);
- **audit log** su `docker/data/audit.log` (JSONL, ruotato a `.1` oltre 5 MB): login, azioni admin,
  inviti, self-update — leggibile dal pannello `/admin` (card "Audit log");
- password degli account con **scrypt + sale** (i vecchi hash sha256 vengono aggiornati al login);
  rate limit sui tentativi di login/register/invite (default 10/min username+IP su login, 5/min su register,
  10/min su invite: `DND5E_LOGIN_MAX_ATTEMPTS` / `DND5E_REGISTER_MAX_ATTEMPTS` / `DND5E_INVITE_MAX_ATTEMPTS`);
- `/.well-known/security.txt` pubblico (punta a `SECURITY.md`); opzionale `DND5E_ADMIN_ALLOWLIST`
  (IP/CIDR) per restringere `/admin`, `adminAuth` e self-update a certi IP — dietro proxy anche
  `DND5E_TRUST_XFF=true` per usare `X-Forwarded-For`; il pannello `/admin` avvisa se un admin non ha 2FA
  (TOTP/passkey) e l'audit log registra i login admin senza 2FA;

Esempio con **Caddy** (HTTPS automatico con Let's Encrypt, Caddyfile di 3 righe), server su `127.0.0.1:3001`:

```bash
sudo apt install -y caddy   # oppure il proxy che preferisci
sudo sh -c 'printf "dnd.esempio.it {\n  reverse_proxy 127.0.0.1:3001\n}\n" > /etc/caddy/Caddyfile'
sudo systemctl enable --now caddy
```

Per le **passkey WebAuthn** (login senza password, pulsante 🔑 anche nella pagina `/login`) servono HTTPS + queste env in `docker/.env` — i compose ora le passano al container in automatico (`DND5E_RP_ID`/`DND5E_RP_ORIGIN`); se il proxy passa `Host` intatto il server le deriva da solo. `DND5E_RP_ORIGIN` serve anche al controllo Origin dei WebSocket:

```bash
# in docker/.env (o .env della root del clone)
DND5E_RP_ID=dnd.esempio.it
DND5E_RP_ORIGIN=https://dnd.esempio.it
```

### Accesso anche dalla LAN (oltre a https dal proprio proxy)

Se vuoi che le app in LAN trovino il server con la scansione rete (`ws://192.168.1.36:3001`) mentre
da remoto si passa dal proprio proxy su 443, avvia con l'override LAN (bind solo sull'IP LAN: la 3001
resta chiusa verso Internet):

```bash
# in docker/.env: DND5E_LAN_IP=192.168.1.36
cd docker
docker compose -f docker-compose.yml -f docker-compose.lan.yml up -d --build
docker ps   # 5emanager-server mostra 192.168.1.36:3001:3001
```

## 3) Deploy remoto passo-passo (VPS + dominio + proprio reverse proxy)

Prerequisiti: dominio con **record A** → IP pubblico del server, porte **80/443 aperte** nel firewall
(es. `ufw allow 80/tcp && ufw allow 443/tcp`), Docker + compose installati, repo clonato in `/opt/5emanager`.

```bash
# 1) server in HTTP/LAN (build sempre dal sorgente locale)
cd /opt/5emanager
docker compose up -d        # dalla root del clone; oppure: cd docker && cp .env.example .env && docker compose up -d --build

# 2) token admin e (per le passkey) RP ID/origin — in .env (root o docker/.env):
#    DND5E_ADMIN_TOKEN=<token-lungo-casuale>
#    DND5E_RP_ID=dnd.esempio.it
#    DND5E_RP_ORIGIN=https://dnd.esempio.it

# 3) il proprio reverse proxy con HTTPS (esempio Caddy, cert automatico)
sudo apt install -y caddy
sudo sh -c 'printf "dnd.esempio.it {\n  reverse_proxy 127.0.0.1:3001\n}\n" > /etc/caddy/Caddyfile'
sudo systemctl enable --now caddy

# 4) verifica automatica
./deploy/smoke-test.sh https://dnd.esempio.it
# (controlla: index, /version.json, /api/info, /admin, handshake WebSocket 101, redirect http->https)
```

- Web app: `https://dnd.esempio.it` · Admin: `https://dnd.esempio.it/admin` · Multiplayer: `wss://dnd.esempio.it`
  (la web app deriva `wss://` in automatico dall'origin https; nelle app native inserisci `wss://dnd.esempio.it`).
- **Passkey**: su HTTPS con `DND5E_RP_ID`/`DND5E_RP_ORIGIN` (o `Host` passato dal proxy).
- **Primo admin**: con zero account apri `/setup` e crea il primo admin; poi pannello `/admin` col token.
  In alternativa imposta `DND5E_ADMIN_USER` prima del primo avvio.
- **Aggiornamenti**: `/admin` → "⬇️ Aggiorna la webapp del server ora" (scarica `web-dist.zip` dalla
  release GitHub con backup/rollback). Per il container: update ufficiale senza `git pull` = `docker compose pull && docker compose up -d`;
`git pull && docker compose up -d --build` solo se hai modificato il sorgente.
- **Backup dati**: `tar czf backup-data.tgz -C docker data` (campagne, account incl. TOTP/passkey, librerie).
- **Sicurezza**: mantenere `DND5E_ADMIN_TOKEN` segreto, **non esporre mai la 3001 su Internet senza TLS**,
  limita `/admin` se necessario (allowlist IP nel proprio proxy), proteggi `docker/data` (hash password, secret TOTP, chiavi pubbliche passkey).

## Variabili d'ambiente utili (container `5emanager`)

| Variabile | Default | Significato |
|---|---|---|
| `PORT` / `HOST` | `3001` / `0.0.0.0` | porta e bind del server |
| `DND5E_DATA_DIR` | `/data` | dove salva campagne, account e schede (volume persistente) |
| `DND5E_STATIC_DIR` | `/app/apps/web/dist` | web app servita (buildata dentro l'immagine) |
| `DND5E_ADMIN_TOKEN` | *(vuoto)* | token per `/admin`, `/api/setup` e `POST /api/update/apply`. Se mancante, l'entrypoint Docker ne genera uno (log + `/data/admin-token.txt`) — **da impostare, oppure recuperare dai log in produzione** |
| `GITHUB_TOKEN` | *(vuoto)* | solo se il repo GitHub fosse privato: sblocca check-update e self-update |
| `DND5E_RP_ID` / `DND5E_RP_ORIGIN` | derivati da `Host` | passkey WebAuthn: dominio e origin https — impostali se il proprio reverse proxy non passa `Host` intatto (vedi §2) |
| `DND5E_ADMIN_USER` | *(vuoto)* | username che diventa admin a prescindere dal file (bootstrap primo admin) |
| `DND5E_LAN_IP` / `DND5E_LAN_IPS` | auto (interfacce di rete) | in Docker gli IP rilevati sono quelli del bridge (172.x): impostali con l'IP LAN reale dell'host (es. `DND5E_LAN_IP=192.168.1.36`) così la scansione LAN delle app mostra l'indirizzo giusto |
| `DND5E_REQUIRE_AUTH` | `true` (nei compose) | **webapp di Docker chiusa**: senza account non si accede al sito (si vede solo la pagina di login; `/api/login`, `/api/register`, `/api/info`, `/setup`, `/version.json` restano pubblici). Sui WS `create`/`join`/`action` richiedono la sessione. Le app scaricabili (AppImage/APK/…) restano indipendenti: là il login è facoltativo. Impostarlo a `false` solo in una LAN fidata |
| `DND5E_REGISTRATION` | `approval` | valore **iniziale** della modalità di registrazione (`approval`/`open`/`invite`); cambiando da `/admin` → Impostazioni server il nuovo valore è **persistente e ha priorità** sull'env (salvato in `docker/data/accounts.data`) |

## Comandi utili

```bash
docker compose logs -f 5emanager        # log del server
docker compose ps                       # stato
docker compose down                     # ferma
docker compose up -d --build            # rebuild dopo un git pull (solo con modifiche locali al codice)
docker compose pull && docker compose up -d   # update ufficiale senza git pull (tag latest GHCR)
# backup dei dati (campagne+account+librerie):
tar czf backup-data.tgz -C docker data
```

## Self-update della web app (niente terminale)
Dal pannello admin (`/admin` → "Strumenti admin" → **⬇️ Aggiorna la webapp del server ora**)
il server scarica `web-dist.zip` dall'ultima release GitHub, la scompatta sopra la build corrente
(con backup automatico in `dist.bak` e ripristino in caso di errore). Poi basta ricaricare la pagina.
Se `DND5E_ADMIN_TOKEN` è impostato, il pulsante chiede il token.
