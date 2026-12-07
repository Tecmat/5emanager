# Roadmap — espansione di 5e Manager

## 🔜 Prossime priorità — post P2P LAN (v0.1.52+, proposte da discutere insieme)

Il multiplayer P2P sulla stessa WiFi funziona (scoperta LAN, codice invito/QR, beacon, relay).
Prossimo blocco di lavoro, in ordine di valore/costo. Ogni voce indica dove si innesta:
`packages/core` (regole/campagna), `apps/web` (UI + `p2p.ts`/`netStore.tsx` per il trasporto),
`packages/server` (relay/announce), `data-srd` (dati).

### Fase 1 — robustezza P2P + polish UX (alto valore, basso costo)
- ✅ **Persistenza campagne P2P sull'host** (v0.1.53): snapshot automatico in IndexedDB (max 20, **senza password**) + lista "Riprendi / Elimina" nella tab Campagna; `resumeCampaign` nel core con test, `existing` negli host P2P (RTC/relay/LAN) — `p2pSaved.ts`, `p2p.ts`, `CampaignTab.tsx`
- ✅ **Ripristino a id stabile + password P2P facoltativa** (v0.1.54): `resumeCampaign` mantiene l'id (una sola voce per campagna nella lista salvati); join senza controllo password se l'host non l'ha impostata (P2PHost/P2PRelayHost/P2PLanHost)
- ✅ **Esporta PDF senza pop-up** (v0.1.54): `printSheet` stampa da iframe nascosto invece di `window.open` (bloccato su WebView Android / WebKitGTK Tauri) — `pdf.ts`
- ✅ **Scansione QR con preview** (v0.1.54): overlay fotocamera in-app che si chiude da solo al riconoscimento; fallback sull'app fotocamera di sistema (`input capture="environment"`) se BarcodeDetector/getUserMedia mancano — `qr.ts`
- ✅ **Fix plugin Android invisibili (UpdateInstaller/LanBeacon)** (v0.1.54): il template Capacitor 7 genera `MainActivity` senza `onCreate`, quindi il fallback della patch registrava i plugin DOPO `super.onCreate` (invisibili alla WebView → "plugin mancante"); ora registrati prima + assert che blocca la CI se l'ordine è sbagliato — `patch_android.py` (testato su template finto, idempotente)
- ✅ **Tab dedicata "💾 Campagne P2P"** (v0.1.55): gestione snapshot (riprendi via segnale cross-tab / rinomina / **elimina con conferma** / ☁️ sync sull'account server) — `P2PCampaignsTab.tsx`, `p2pSaved.ts`
- ✅ **Kick giocatore** (v0.1.55): `kickPlayer` nel core (solo master, no self-kick) + disconnessione immediata su server e host P2P (RTC/relay/LAN) + 🚫 nel pannello master e nel `/admin` — test core + server
- ✅ **Avvisi richiesta join P2P** (v0.1.55): "📨 inviata" all'invio, ack `joinPending`/`p2pJoinSent` quando arriva all'host → "✅ in attesa del master"
- ✅ **Ruoli admin sul server** (v0.1.55): `role` sugli account (v4, `DND5E_ADMIN_USER`, primo account admin), `adminSetRole`/`adminResetPassword`/`adminCampaignDetail`/`adminKickPlayer`, login admin → pannello senza token; UI in `admin.html`; test `roles.test.ts`
- ✅ **Sync remoto first-class** (v0.1.55): libreria schede in Home (☁️ salva tutte / scarica tutte / per-scheda) + campagne P2P sull'account (`saveP2PCampaign`/`deleteP2PCampaign`)
- ✅ **Self-update desktop Windows/macOS** (v0.1.56): prima il check prendeva sempre l'AppImage e il rename sull'exe in esecuzione falliva su Windows (riavvio ma versione vecchia); ora asset per-SO (`pick_release_asset`), su Windows estrazione zip via PowerShell + batch staccato che copia i file a processo uscito e riavvia, su macOS swap del .app via script — `src-tauri/src/lib.rs`, `update.ts`
- ✅ **2FA TOTP** (v0.1.57): RFC 6238 puro (`node:crypto`, test vettori RFC) — setup con QR otpauth + 8 codici backup (hash), login in 2 passi (`totpRequired` → `loginTotp`/`loginTotpBackup` monouso), throttle 5/min, disattiva con password; UI in Campagna → Account; test `totp-flow.test.ts`
- ✅ **Android: diagnostica pre-installazione APK** (v0.1.57): il plugin `UpdateInstaller` valida prima di aprire il prompt (magic PK, `getPackageArchiveInfo`, no downgrade versionCode, **firma confrontata con l'app installata**) e scarica su `.part` + rename — “app non installata” su Samsung diventa un errore chiaro (tipico: debug-signed vs release-signed); CI avvisa se manca il keystore (Play Protect)
- ✅ **Android: firma stabile degli APK in CI** (v0.1.58): keystore debug committato (`apps/web/android-overlay/debug.keystore`) iniettato come `signingConfigs.debug` da `patch_android.py` → stessa firma su ogni build, niente più `INSTALL_FAILED_UPDATE_INCOMPATIBLE` (“app non installata” su Samsung); `patch_signing.py` inserisce `release` nel blocco `signingConfigs` esistente; test `android-patch.test.ts` su progetto Capacitor finto; procedura di migrazione nel runbook privato (non versionato)
- ✅ **Passkey WebAuthn** (v0.1.59): login passwordless (`@simplewebauthn/server` v13) — registrazione passkey sull'account (max 10, counter anti-replay in `accounts.data` v6), login con o senza username (discoverable), la passkey vale come 2FA (niente TOTP in più), throttle 5/min, gestione chiavi in Campagna → Account; richiede HTTPS (secure context), RP ID/origin da `DND5E_RP_ID`/`DND5E_RP_ORIGIN`; test `passkeys.test.ts`
- ✅ **Deploy HTTPS pronto all'uso + fix wss://** (v0.1.60): la web app deriva ora `wss://` quando la pagina è in https (prima sempre `ws://` → mixed-content bloccato dietro nginx); compose nginx imposta `DND5E_RP_ID`/`DND5E_RP_ORIGIN` dal dominio (passkey); `deploy/smoke-test.sh` (index, /version.json, /api/info, /admin, handshake WS 101, redirect 301); guida passo-passo VPS+dominio+certbot in `docs/DOCKER.md`; test `net-ws-url.test.ts`
- ✅ **Deploy: .env non più tracciato** (v0.1.62): `docker/.env` rimosso dal repo (resta solo `.env.example` + `.gitignore` per `.env`, `data/`, `certs/`, `certbot-webroot/`) → niente più conflitti ai `git pull` dopo aver impostato dominio/token; docs aggiornati a `cp .env.example .env`
- ✅ **Deploy con nginx esterno** (v0.1.63): `docker/docker-compose.external-nginx.yml` (server solo su `127.0.0.1:3001` + env passkey dal dominio) + snippet host nginx pronti (`deploy/nginx-external.conf` + `deploy/nginx-upgrade-map.conf` per l'upgrade WebSocket) + guida in `docs/DOCKER.md` §2b
- ✅ **Server remoto: setup iniziale + admin panel statistiche** (v0.1.64): entrypoint Docker genera `DND5E_ADMIN_TOKEN` (log + `/data/admin-token.txt`); `/setup` + `POST /api/setup` creano il primo admin (bloccato dopo, protetto da token); `auth` ora include `role` e l'app mostra 🛡️ Pannello admin agli admin (link `/admin` ↔ `⬅️ App`); pannello con login count/ultimo login/2FA/passkey/P2P per utente, schede per campagna, totali server, azioni `adminDisableTotp`/`adminClearPasskeys`; **fix EXDEV** nel self-update web su overlayfs Docker (`moveDir` con fallback a copia); test `setup-exdev.test.ts`
- ✅ **LAN IP reale in Docker** (v0.1.66): dentro il container `networkInterfaces()` vede solo il bridge 172.x → nuova env `DND5E_LAN_IP`/`DND5E_LAN_IPS` (passata da tutti i compose via `.env`) così `/api/info` e i log annunciano l'IP LAN giusto (es. 192.168.1.36) alla scansione LAN delle app; test in `setup-exdev.test.ts`
- ✅ **Setup primo avvio + login in Home + server di default + require-auth Docker** (v0.1.68): pagina di setup al primo avvio (`SetupPage`, `dnd5e.setup.v1`: nome/lingua/tema + server ws/wss o "solo locale"); card "Server e account" in Home con scelta server (https→wss automatico via `toWsUrl`), login con **mantieni l'accesso** (remember token persistente, auto-login `loginToken` al riavvio) e link "Il mio account" + "Pannello admin" (solo admin); se loggato il server del login è il default per campagne/sync; server: `DND5E_REQUIRE_AUTH=true` (default nei compose Docker) → senza login il sito serve solo la pagina di login (`public/login.html`, cookie `dnd5e_session`, API `/api/login|login-token|register|logout|me`) e sui WS serve la sessione; `DND5E_REGISTRATION=open|approval` (env + `adminSetRegistration` in `/admin`, esposto in `/api/info`); su webapp servita dal server la sezione P2P è nascosta (`isServerWebapp`); test `auth-gate.test.ts` + `toWsUrl`
- ✅ **Riconnessione automatica** (v0.1.67): token identità persistente per campagna (localStorage) inviato in create/join; sul drop il server/host marca il giocatore `online: false` con grace period (60s, `DND5E_REJOIN_GRACE_MS`) invece di rimuoverlo subito, e il client rientra da solo con backoff (fase `reconnecting`, badge in header) senza reinserire la password — stesso playerId e scheda; kick/leave invalidano il token; badge 🔌 "disconnesso" in lobby, DM screen e pannello master; P2P: grace sugli host RTC/relay/LAN + rientro col token (`getP2PRejoinToken`) e auto-reconnect del client LAN — `core/campaign.ts` (`setPlayerOnline`), `netStore.tsx`, `p2p.ts`, `packages/server` (rejoinTokens + `p2pPeerGone`); test `rejoin.test.ts` + core
- ✅ **Chat di campagna** (v0.1.65): nuova azione `chat` in `core/campaign.ts` (cap 200 messaggi, sanifica, autore+ora) condivisa server WS e P2P — card 💬 in Campagna online con invio su Invio; test in `campaign.test.ts`
- ✅ **Turno evidente** (v0.1.65): riga del combattente di turno con outline animato, tag “⚔️ È il tuo turno!” e beep WebAudio (niente asset) quando inizia il tuo turno, con toggle 🔔 suono (persistente in localStorage)
- ✅ **Polish UI** (v0.1.61): onboarding primo avvio wizard 3 passi (nome/razza/classe → punteggi array-standard o 4d6 → crea, con Salta/Form completo), palette comandi **Ctrl/Cmd+K** con filtro e tastiera (↑↓+Invio), skeleton di caricamento, empty state Home con CTA, banner di errore con pulsante chiudi; test jsdom `polish.test.tsx`

- ✅ **Hardening per HTTPS pubblico** (v0.1.82): `/.well-known/security.txt` pubblico + `SECURITY.md`; `DND5E_ADMIN_ALLOWLIST` (IP/CIDR) su `/admin`/`adminAuth`/self-update (+`DND5E_TRUST_XFF` dietro proxy); rate limit configurabili `DND5E_REGISTER_MAX_ATTEMPTS`/`DND5E_INVITE_MAX_ATTEMPTS`; card 🔐 Sicurezza in `/admin` con warning admin senza 2FA + audit `admin-login-no-2fa` — test `hardening.test.ts`
- ✅ **Timer di turno sincronizzato** (v0.1.82): `turnTimerSec`/`turnStartedAt` in `CombatState` (impostato da `nextTurn`), azione master `setTurnTimer`, countdown identico per tutti in Campagna online (🌐) e timer in CombatTab locale — test `turn-timer.test.ts`
- ✅ **Gesture touch sulla mappa tattica** (v0.1.82): pinch-zoom + pan con due dita, pan con un dito, zoom rotella, reset vista in `TacticalMap.tsx` (viewBox dinamico)

- ✅ **Fix P2P sparito sulle app desktop (Tauri)** (v0.1.83): `isServerWebapp()` legge prima il marker esplicito `<meta name="dnd5e-server">` che il server inietta nell'HTML della webapp servita (CSP-safe, robusto su `tauri://`/`tauri.localhost`), poi un'euristica origin corretta (mai Tauri, mai vite 5173) — test `setup-gate.test.ts` + `login-page.test.ts`

- ✅ **Immagine server su GHCR** (v0.1.84): ogni release pusha `ghcr.io/tecmat/5emanager-server:<versione>` + `:latest` (job `docker-server` in release.yml); compose root e `docker/` usano quell'immagine di default → update = `docker compose pull && docker compose up -d`, niente build locale (`--build` resta per modifiche locali); hint aggiornati in `/admin` e nel messaggio 409 di `what=server`

- ✅ **Tab Account dedicata** (v0.1.85): account (login/logout, 2FA, passkey, libreria) spostato da Campagna a una tab propria (`AccountTab.tsx`) con card Sessione / Sicurezza / Libreria; link da Campagna e da Home ("Il mio account"); testi coerenti (niente più "Campagna → Account"), etichetta "Vai a Campagna" unificata — test `uiSettings.test.ts` aggiornati
- ✅ **Editor regole base (SRD)** (v0.1.85): card in Contenuti custom (`SrdEditorCard.tsx`) con categoria + filtro + editing JSON, validazione, ripristino originale, esporta/importa JSON; override persistenti (`dnd5e.srd.overrides.v1`) applicati sopra l'SRD nel registry a caldo — `srdOverrides.ts`, test `srdOverrides.test.ts`

- ✅ **Login con passkey anche dalla pagina /login** (v0.1.86): endpoint HTTP pubblici `/api/passkey/options` + `/api/passkey/verify` (challenge monouso 3 min, rate limit `DND5E_PASSKEY_MAX_ATTEMPTS`, audit `login-passkey`), pulsante 🔑 in `login.html` con client WebAuthn hand-rolled (niente libreria nel standalone); compose (root e docker/) ora passano `DND5E_RP_ID`/`DND5E_RP_ORIGIN` al container — test `passkey-http.test.ts` (6)

- ✅ **Coerenza UI/UX: niente più form account duplicati** (v0.1.88): la card "Server" in Home ora è compatta (picker server + stato: tag utente/ruolo/libreria/modalità + Vai a Campagna / Il mio account / Pannello admin; se non loggato, solo hint + pulsante Account) — login/registrazione/2FA/passkey/esci vivono solo nella tab Account
- ✅ **Rifiniture estetiche** (v0.1.88): icone allineate nei titoli card, striscia dorata della card che si accende on-hover, hover righe tabella più leggibile, ::selection e scrollbar tematizzate, bordo inferiore delle sezioni Home

- ✅ **Docker: update senza `git pull`** (v0.2.1): tag immagine `${DND5E_SERVER_TAG:-latest}` nei compose + `DND5E_SERVER_TAG` in `.env.example` + docs; `docker compose pull && docker compose up -d` prende la nuova release da GHCR
- ✅ **Flatpak** (v0.2.1): manifest `flatpak/io.github.Tecmat.Manager5e.yml` + launcher + desktop/metainfo/icone, CI `.github/workflows/flatpak.yml` (bundle single-file + repo OSTree su release), guida `docs/FLATPAK.md` (anche sottomissione Flathub)
- ✅ **Windows installer NSIS** (v0.2.1): `bundle.windows.nsis` in `tauri.conf.json` (currentUser, IT/EN) + job release che produce `*-setup.exe` oltre allo zip portatile
- ✅ **Upload AAB automatico su Play in CI** (v0.2.10): job `play-upload` in `release.yml` + `scripts/play-upload.mjs` (Play Developer API v3 hand-rolled: JWT RS256 via `node:crypto`, zero dipendenze nuove) — secret `PLAY_SERVICE_ACCOUNT_JSON`, traccia di default `closed` (test chiusi, var `PLAY_TRACK`), `PLAY_PACKAGE_NAME` opzionale; senza secret/keystore il job avvisa senza fallire la release
- ✅ **Repo Flatpak OSTree firmato GPG in CI** (v0.2.10): con i secret `FLATPAK_GPG_PRIVATE_KEY`/`FLATPAK_GPG_PASSPHRASE` il workflow firma commit+summary (`flatpak build-update-repo --gpg-sign`) e pubblica la chiave pubblica `5emanager.gpg` nel repo su Pages — client: `flatpak remote-add --gpg-import=...` senza disabilitare la verifica (requisito Flathub)
- ✅ **GH_TOKEN nei workflow** (v0.2.10): la pubblicazione su gh-pages usa il PAT `GH_TOKEN` se impostato, con fallback su `GITHUB_TOKEN`; nuovo workflow `ops.yml` (workflow_dispatch) con azioni `rerun-failed` e `merge-pr` eseguite via `gh` con il secret — il token resta solo nello secret store
- ✅ **Fix tema condiviso su Docker** (v0.2.10): impostazioni UI per-account (`dnd5e.ui.v1::<username>`) sulla webapp server con login + tema applicato anche a login/admin/setup/invite via `theme.js` (route pubblica `/theme.js`, palette sync testate)
- ✅ **Icone rework** (v0.2.10): tile candy con gradiente del tema e glifo centrato (`.candy-icon`), 20 icone nuove, emoji principali dell'UI convertite in icone
- ✅ **Flatpak app nativa (Tauri)** (v0.2.10): il manifest compila il binario desktop (`cargo build --release`, ext rust-stable, dev WebKitGTK via apt) — niente più browser su 127.0.0.1; come l'AppImage
- ✅ **Diario tipizzato** (v0.2.11): tipi di voce (sessione/combattimento/nota/ricompensa/level-up/altro) con badge, selettore e filtro; voci automatiche con kind corretto
- ✅ **Campagna: promemoria master per giocatore** (v0.2.11): set/sospendi/riattiva/elimina dal master, banner + notifica al giocatore alla scadenza, dismiss "Ho visto"
- ✅ **Log eventi campagna con timestamp + export Markdown** (v0.2.11): `campaign.events` (cap 300) + pulsante "Esporta diario (Markdown)" con note/eventi/chat/log/statistiche
- ✅ **Condizioni con durata in round scelta dall'UI** (v0.2.11): input round nel selettore condizioni (prima hardcoded 2)
- ✅ **Fix pan mappa col mouse** (v0.2.11): pan solo zoomato + soglia 6px; token stopPropagation — la mappa non segue più il mouse sui click
- ✅ **Fix "Clona" schede pregen** (v0.2.11): createSheet+selectSheet nello stesso click sovrascrivevano lo stato (closure stantia) — ora `persist` con updater funzionali su `dataRef`; test di regressione `pregen-clone.test.tsx`
- ✅ **Righello di misura sulla mappa** (v0.2.11): modalità "Misura", distanza in celle/ft (Chebyshev × 5 ft) con `measureCells` in core + test
- ✅ **Fog of war + luci token** (v0.2.11): master copre/scopre rettangoli di celle (`setFogRect`/`clearFog`), joueurs vedono celle nere; luce per token dal DM screen (`setLight`) con cerchi sulla mappa; sync WS/P2P + eventi
- ✅ **Pin messaggi chat** (v0.2.11): master fija/sfissa in cima (`pinChat`, `campaign.pinned`)
- ✅ **Macro dadi nominate** (v0.2.11): salva {nome,expr} (max 30, validata), click = tira subito; migra il vecchio formato string[]
- ✅ **Esporta scheda Markdown + JSON singola + Duplica scheda** (v0.2.11): `sheetToMarkdown` (testato), export `.json` reimportabile, `duplicateCharacter` (nuovo id, copia profonda)
- ✅ **Scala UI 85–125%** (v0.2.11): slider in Aspetto, `uiScale` in uiSettings, zoom CSS su :root, clamp in load
- ✅ **Barra PF colorata** (v0.2.11): HpBar in DM screen/combat/party/Overview, `hpColor` testato
- ✅ **Filtro storico tiri** (v0.2.11): chip tutti/attacchi/danni/initiative in CombatLog
- ✅ **Versionamento delle schede** (v0.2.0): snapshot persistenti per scheda (auto max 1/ora, manuali con etichetta, automatico prima del level-up) + ripristino/elimina — `versions.ts`, `VersionsCard.tsx`, hook in `store.tsx`
- ✅ **E2E multiplayer** (v0.2.0): server di gioco in CI (porta 3999) + host via UI e player via WS: join, scheda, XP del master — `e2e/multiplayer.spec.ts`, `playwright.config.ts`
- ✅ **Audit dati SRD in CI** (v0.2.0): validazione completa + conteggi (12 classi, ≥3 archetipi/classe, ≥100 incantesimi) — `packages/data-srd/test/audit.test.ts`
- ✅ **CHANGELOG pubblico + novità in-app** (v0.2.0): `CHANGELOG.md` + dialog "Novità della vX" al cambio versione — `news.ts`, `App.tsx`
- ✅ **Tira dado animato + suono opzionale** (v0.1.98): il totale "rotola" con valori casuali durante il tiro (rispetta `data-animations=off`) e click WebAudio opzionale con toggle 🔊/🔕 persistente — `DiceRoller.tsx`, `styles.css`
- ✅ **E2E Playwright: flusso PG completo** (v0.1.98): crea mago → +300 XP → level-up → lancia incantesimo → voce nel diario — `e2e/app.spec.ts`
- ✅ **Pronto per il Play Store** (v0.1.89): AAB release-signed `app.aab` in release (con keystore nei secret) oltre all'APK; self-update via APK **disabilitato su install Play** (`isPlayInstall` nel plugin → pulsante apre il Play Store, policy Google rispettata); `PRIVACY.md` + runbook Play (Data Safety, listing IT/EN, track — privato, non versionato); test `update-playstore.test.ts`

- ✅ **Restyling v0.1.90**: badge dorato con icona spade nell'header del brand (`brand-badge` in `App.tsx`), tab attive con pill piena e hover sulle inattive, hero Home più grande (titolo 30px), placeholder avatar con bordo e gradiente, hover del pulsante danger con glow rosso, tag "custom" delle sheet con accento — `styles.css`

- ✅ **AAB release-signed validato end-to-end (v0.1.91)**: con i 4 secret Android impostati (`ANDROID_KEYSTORE_B64` + password/alias), il job `android` della release firma `assembleRelease` e produce **`app.aab`** (asset Play Store) oltre a `app.apk` release-signed — `versionCode` automatico 191

- ✅ **Play Store: targetSdk 36 + R8 attivo (v0.1.92)**: `patch_android.py` porta il template a `compileSdk/targetSdk 36` (requisito Play 2026), AGP 8.13.0 + Gradle 8.14.2 + androidx Activity 1.10.1 / Core 1.16.0 / AppCompat 1.7.1; release con `minifyEnabled true` + `shrinkResources true` e `-keep class com.tecmat.emanager.**` per i plugin custom (bridge JS); CI installa `platforms;android-36` + `build-tools;36.0.0`
- ✅ **Fix crash all'avvio su build Play (v0.1.93)**: R8 troppo aggressivo (`proguard-android-optimize.txt`) poteva rompere bridge WebView/plugin a runtime → si usa il default non-ottimizzato `proguard-android.txt` (mapping.txt resta nell'AAB) + keep espliciti `com.tecmat.emanager.**` / `com.getcapacitor.**` / `org.nanohttpd.**` + `-keepattributes JavascriptInterface,...` + `-keepclassmembers @JavascriptInterface`; test `android-patch.test.ts` con fixture completo e caso minimo

### Fase 2 — espansione gameplay (medio termine)
- ✅ **Mappa tattica minimale** (v0.1.69): griglia 5 ft con token trascinabili (`TacticalMap.tsx`), stato in `combat.map` (`core/rules/combat.ts`: `ensureMap`/`moveToken`/`setMapSize`) e azioni `moveToken`/`setMapSize` in `core/campaign.ts` — sincronizzata via `state` su server e P2P; permessi: master sempre, PG solo il proprio token nel suo turno; ridimensionabile dal master; token auto-assegnati ad addEnemy; presente in combattimento live (Campagna) e locale (CombatTab); test in `campaign.test.ts`
- ✅ **Party tracker lato master sempre visibile** (v0.1.69): DM screen sempre attivo per il master (PF/CA/percezione passiva/intuizione/condizioni/esaurimento + badge disconnesso) + striscia compatta "Party" nell'header campagna con PF/CA di ogni PG anche fuori dal combattimento
- ✅ **Log per round + statistiche di campagna + export campagna intera** (v0.1.70): `Campaign.stats` (`DEFAULT_STATS`: attacchi / danni inflitti / danni subiti / PF curati / uccisioni / round, aggiornati in `applyCampaignAction` per `attack`, `damage`/`heal`, `masterDamage`/`masterHeal`, `nextTurn`); card 📊 "Statistiche di campagna" in Campagna + bottone 💾 "Esporta campagna (JSON)" (stato completo, `passwordHash` azzerato); log del combattimento esportabile in .txt con marker "▶️ Round N"; test in `shop.test.ts`
- ✅ **Schede pregen** (v0.1.70): `data-srd/data/pregen.json` (4 PG pronti, generati con `createCharacter` + `applyLevelUp`) esportati come `PREGEN_DATA` e clonabili da Home con un click (nuovo id via `uid`, apertura immediata della scheda)
- ✅ **Generatore di dungeon casuale** (v0.1.70): `randomDungeon` in `core/rules/random.ts` + `data-srd/data/dungeon.json` (nomi, 10 tipi di stanza con probabilità di trappola/mostri/tesoro, tabelle trappole/mostri/tesori) — bottone "Dungeon casuale" nella card 🎲 del master con elenco delle stanze; test con rng seeded in `shop.test.ts`
- ✅ **Negozio + crafting con calcolo del resto** (v0.1.70): `payCopper`/`copperToCurrency` (pagamento esatto in rame, rottura della moneta più piccola, resto restituito), `buyItem` (accoda se esiste già, altrimenti nuovo oggetto) e `craftItem`/`missingIngredients` (consumo ingredienti per nome + costo in MO) in `core/rules/inventory.ts`; tipi `ShopItem`/`CraftingRecipe` in core, `ItemKind` allargato a `consumable`/`ammo`/`scroll`; `data-srd/data/shop.json` + `crafting.json` esportati come `SHOP_DATA`/`CRAFTING_DATA`; card 🛒 Negozio e ⚒️ Crafting in Inventario con quantità, prezzo, resto e ingredienti mancanti; test in `shop.test.ts`
- ✅ **Rework UI in tema D&D** (v0.1.70): palette cuoio/parchment (dark caldo + light pergamena), font serif display per titoli e brand (`--font-display`), card "placca" con bordo dorato, header con bordo dorato, bottoni uniformi (raggio 8px, primary con gradiente oro), tabelle con intestazione dorata e righe alternate, grigliettina di sfondo sottile stile mappa; temi chiaro/scuro preservati (`styles.css`)

### Fase 3 — piattaforme e dati (visioni)
- ✅ **PWA offline completa + promemoria sessione** (v0.1.71): `sw.js` precache di shell/asset/icone/`version.json`, cache-first per JS/CSS (i chunk lazy includono i dati SRD), network-first per le pagine con fallback offline sulla shell, indicatore "⚠️ senza rete" in header; promemoria di sessione con Notification API (card 🔔 in Home: data/ora + testo, notifica alla scadenza anche con PWA installata, banner se scaduto ad app chiusa) — `reminder.ts`, `ReminderCard.tsx`, `App.tsx`
- ✅ **Import da D&D Beyond** (v0.1.71): `ddbImport.ts` best-effort su export JSON propri (nome, razza+sottorazza, classe, livello, caratteristiche; 12 classi e 9 razze SRD mappate EN/IT; livello ricostruito con PF medi e ASI/sottoclasse automatici; avvisi per multiclasse e campi non mappati) — bottone "Importa da D&D Beyond" in Home; test in `apps/web/test/uiSettings.test.ts`
- ✅ **Sync cloud opzionale** (v0.1.68): login multi-dispositivo con libreria schede sull'account (`saveCharacter` per id = last-write-wins), campagne P2P sincronizzabili sull'account
- ✅ **Test e2e Playwright** (v0.1.71): `playwright.config.ts` + `e2e/app.spec.ts` (flusso: setup → crea PG → tab scheda → tira dado; personalizzazione UI: palette + icone + tab nascoste), job CI `e2e` con Chromium headless (`npx playwright install --with-deps chromium`), script `npm run test:e2e`
- ✅ **Nginx rimosso completamente dal progetto** (v0.1.74): eliminati `docker/docker-compose.nginx.yml`, `docker/docker-compose.external-nginx.yml`, `docker/nginx/`, `deploy/nginx-external.conf`, `deploy/nginx-upgrade-map.conf` e i riferimenti in `.env.example`/`.gitignore`; resta solo il server su `:3001` (compose root + `docker/docker-compose.yml` + override `docker-compose.lan.yml`). Le doc (`docs/DOCKER.md` §2-3, `docs/DEPLOY_DEBIAN.md` §4, `docs/SERVER.md`) spiegano i requisiti del reverse proxy proprio (TLS + WebSocket upgrade + Host/X-Forwarded-Proto + timeout alti) con esempio Caddy e le env `DND5E_RP_ID`/`DND5E_RP_ORIGIN` per le passkey — l'utente sceglie liberamente proxy e servizio HTTPS
- ✅ **Fix "tab scomparse dopo update" (Windows/Tauri, v0.1.73)**: `loadUISettings` ora valida ogni campo di `dnd5e.ui.v1` (enum/colori hex/array) con self-heal — una chiave corrotta cade sui default invece di crashare il render; `applyUISettings` ignora colori non-hex e radius NaN; `orderTabs`/`moveId` sono a prova di input non-array; recovery `?resetui=1` in `main.tsx` + tasto "Ripristina impostazioni UI" nell'ErrorBoundary (cancella solo le chiavi UI, le schede in IndexedDB restano) — non serve più cancellare `AppData/Local/com.tecmat.5emanager`. Test in `uiSettings.test.ts` (+6)
- ✅ **Setup client solo sulle app, non sulla webapp del server** (v0.1.72): `shouldShowClientSetup` in `SetupPage.tsx` — sulla webapp servita dal Docker non appare la scelta "server remoto / solo locale" (il server è la pagina stessa; c'è il login require-auth e, lato server, il primo setup admin `/setup`); sulle app scaricate e in dev resta. Test `setup-gate.test.ts`
- ✅ **Pacchetto AUR `5emanager-bin`** (v0.1.72): `deploy/aur/` (PKGBUILD + .SRCINFO + desktop + icona) che installa l'AppImage ufficiale; il job `desktop` di `release.yml` pubblica anche l'asset con nome stabile `5emanager-<ver>-x86_64.AppImage`; job CI `aur` valida il PKGBUILD in container Arch; guida in `deploy/aur/README.md`
- ✅ **Personalizzazione interfaccia** (v0.1.71): tema auto/scuro/chiaro, 6 palette predefinite + colori custom (accent/accent2 via CSS var su `:root`), stile bordi morbido/squadrato/pill + raggio angoli, set icone "classiche" interne o **Lucide** (open source, ISC — `lucide-react`), riordino (↑↓) e mostra/nascondi delle **tab principali e delle tab della scheda**; scorciatoie 1-9 seguono l'ordine visibile; persistenza `dnd5e.ui.v1` applicata prima del primo render — `uiSettings.ts`, `tabs.ts`, `AppearanceCard.tsx`, `App.tsx`, `main.tsx`
- ✅ **iOS via Capacitor** (v0.1.71): job CI `ios` in `release.yml` (runner macos) builda un **IPA unsigned** per sideload (AltStore/Sideloadly) e lo allega alla release; guida firma/TestFlight/App Store in `docs/IOS.md` (`apps/web/ios` gitignored come `android`)

> Questa sezione riorganizza e dà priorità alle "idee P3" elencate più sotto.

## ✅ P1/P2 completate (v0.1.13, branch vibe/dnd5e-scheda-f0caaa)

- ✅ **P1 Upcast del danno**: `upcastExtraDice`/`spellDamagePreview` nel core (parse dell'`higherLevel`, es. +1d6/slot) — anteprima "a slot N°: danno X + Y" in tab Incantesimi e voce `upcast +NdM` nel diario al lancio
- ✅ **P1 XP a tutta la party**: azione `masterAddXpAll` (server + P2P) + bottone ⭐ nel pannello master
- ✅ **P1 Inventario di gruppo + tesoreria condivisa**: `Campaign.groupInventory`/`groupCurrency` con azioni `groupAddItem` (tutti), `groupRemoveItem`/`groupGiveItem`/`groupAddCurrency` (master), card 🎒 in Campagna; migrazione campagne existentes (`migrateCampaign`)
- ✅ **P1 Note di sessione condivise**: `Campaign.notes` + azione `setCampaignNote` (master), card 📝 in Campagna
- ✅ **P1 Reminder TS concentrazione**: `damageCombatant` logga `🎯 TS Cos CD max(10, metà danno)` quando un combattente concentrato subisce danni
- ✅ **P1 Preferiti incantesimi ⭐**: `Character.favoriteSpells` + stella per riga + filtro "solo ⭐" in Incantesimi
- ✅ **P2 Pergamene/oggetti che lanciano**: `InventoryItem.spellId` + `castItemSpell` (1 carica, nessuno slot, niente componenti materiali) + bottone ✨ in Inventario
- ✅ **P2 Template aree in combattimento**: cono/sfera/linea/cubo con misure in ft su griglia 5 ft (SVG `TemplateView`), azioni `setTemplate`/`clearTemplate` (master o turno corrente), in Combattimento locale e live
- ✅ **P2 Generatore casuale master**: `rules/random.ts` + `data-srd/data/random.json` (nomi, incontri e tesori per tier di livello) — card 🎲 in Campagna con "aggiungi nemici al combattimento" e "metti nel gruppo/tesoreria"
- ✅ **P2 Rarità/valore + vendita**: `rarity`/`valueGp` sugli oggetti, filtro per rarità, colonna valore, bottone 💰 vendi (+MO), "Tesoro totale" in Panoramica-inventario (`totalTreasureGp`)
- ✅ **P2 Undo**: snapshot in memoria (max 30) in `store.tsx`, bottone ↩ in header + **Ctrl/Cmd+Z**; shortcuts **1-6** cambiano tab, **E** edit on/off
- ✅ **P2 Editor incantesimi con preview danno medio** vs baseline SRD per livello + campo **upcast** con anteprima `+NdM per slot` (v0.1.98) — `CustomTab.tsx`, `validate.ts`
- ✅ **P2 Macro tira-dado salvate** (localStorage, chip cliccabili in Tira dado)
- ✅ **P2 Code-splitting**: tab in `React.lazy` + Suspense (chunk separati per tab) — `App.tsx`
- ✅ **P2 Accessibilità** (v0.1.98): `:focus-visible`, `prefers-reduced-motion`, `aria-current` sulle tab attive delle nav, aria-label sui bottoni solo-icona — `styles.css`, `App.tsx`
- ✅ **P2 Esporta log combattimento** (bottone 💾 in Campagna → .txt)
- i18n esteso a tutte le nuove UI (IT/EN)

## 💡 Idee nuove (P3 — proposte, da valutare insieme)

- ✅ **Log dei tiri del combattimento persistente** (v0.1.98): `rollHistory` in `CombatState` (cap 200, tiri di attacco/danno/initiative) + card 🎲 Tiri in `CombatLog.tsx` (locale e online) — test `roll-history.test.ts`
- ✅ Mappa tattica minimale con token trascinabili (griglia 5 ft, drag&drop)
- ✅ Beep/avviso sonoro opzionale al cambio turno (il timer c'è già)
- ✅ Crafting/ricette e compravendita con calcolo del resto
- ✅ Import base da D&D Beyond (parsing del JSON esportato dall'utente — solo dati propri)
- ✅ PWA offline completa (service worker che cachea anche i dati SRD)
- ✅ Notifiche promemoria sessione (v0.1.7x): notifica locale via Notification API su PWA installata (Android/desktop), permesso richiesto dalla card 🔔 — `reminder.ts`, `ReminderCard.tsx` (push server rimandato)
- iOS via Capacitor (stesso codice) — momentaneamente in pausa
- Sync cloud opzionale (login multi-dispositivo, conflitto last-write)
- ✅ Generatore di dungeon/stanze casuali (tabelle JSON, come il generatore incontri)
- ✅ Schede "pronte" (pregen) da sfogliare e clonare
- ✅ Esportazione campagna intera (log + schede + tesoreria) in un file
- ✅ Statistiche di campagna (danni totali, incantesimi lanciati, round) dal log

## ✅ P3 completate (dic 2026, branch vibe/dnd5e-scheda-f0caaa)

- ✅ **P2P semplificato**: codice invito come testo + **QR** + copia/condivisione nativa; flusso host→giocatore→host in 2 passi
- ✅ **Discovery P2P**: gli host si annunciano su un server LAN (`p2pAnnounce`, TTL 90 s) e i giocatori vedono la **lista degli host sulla rete** e si uniscono con un click (il server relay-a solo i codici SDP)
- ✅ Riposo breve con **dadi vita** (`shortRest` in core: PF = tiro + mod Cos per dado, risveglio da 0 PF, cap a PF max) + bottone in Panoramica
- ✅ **Slot equipaggiamento standard** (testa, amuleto, mantello, armatura, guanti, cintura, stivali, 2 anelli, scudo, 2 mani) con validazione: equipaggiare un oggetto libera lo slot (`setEquipped`/`setItemSlot`), warning conflitti (`equipConflicts`), armi in mano libera automatica
- ✅ **Simula il PG fino al 20** (`simulateTo20` in core: ASI automatico, archetipo/stile auto) + test su tutte le classi SRD + bottone 🧪 in tab Custom per validare anche le classi custom
- ✅ **Timer di turno** nel pannello combattimento (avvia/pausa/reset, reset automatico al cambio turno, secondi configurabili)
- ✅ **Tema automatico** dal sistema (`prefers-color-scheme`) se non c'è una scelta salvata
- ✅ Creazione PG migliorata: **stile di combattimento al liv 1** (guerriero) direttamente in creazione
- ✅ **42 archetipi** (3-4 per classe, 8 scuole del mago) in `subclasses-c.json`, selezionabili dal registro

## ✅ P0 completate (dic 2026, branch vibe/dnd5e-scheda-f0caaa)

- ✅ Esaurimento 1–6 con effetti automatici (core `rules/exhaustion.ts`: svantaggio prove, velocità, PF max dimezzati, morte a liv 6) + selettore in Panoramica
- Tiri della morte a click in Panoramica a 0 PF (✓/✗, risveglio a 1 PF, 💀)
- Bonus attacco incantesimo e CD mostrati in Panoramica per ogni classe lanciante (`spellcastingInfoAll`)
- Lancio rituale senza slot (🕯 in tab Incantesimi) + consumo componenti materiali dall'inventario (cariche o quantità)
- Preparazione incantesimi separata per classe (`spellsPreparedByClass`, UI multiclasse)
- Inventario: ricerca, filtri (tipo/magico/equipaggiato), ordinamento, cariche (−/+ /⟳ /imposta), contenitori annidati con peso ricorsivo anti-ciclo
- Mini-DSL effetti (`rules/effects.ts`): `+N CA`, `advantage: saves vs magic`, `+1d6 fire damage`, `proficiency: skill stealth`, resistenze, speed, darkvision, max hp — applicato in derived/combat; editor talenti lo usa
- Editor UI contenuti custom strutturato: nemici (statblock), talenti, razze, archetipi, classi (con anteprima progressione 1–20) + export/import `.5epack`
- DM screen compatto per il master (PF, CA, percez./intuizione passive, condizioni, esaurimento)
- Storage: schede e custom su **IndexedDB** (wrapper hand-rolled, zero dipendenze) con fallback/migrazione da localStorage; export/import intera libreria (`.json`)
- i18n IT/EN base (`i18n.ts`, selettore 🌐 in header, cablato su App + CreateForm)

## ✅ Già implementato (nov 2026)

- **Server multiplayer self-hosted** (`packages/server`, WS + campagne JSON, docs/SERVER.md) — fase 2
- **Combattimento live con action economy** (azione/bonus/reazione/movimento, attaques vs CA, durate condizioni in round) — core + server + tab Campagna — fasi 1–3
- **Statblock nemici** (`enemies.json`: goblin, orco, lupo, scheletro, bandito, ogre) + addEnemy dal master
- Tab "🌐 Campagna": crea/unisciti, carica scheda locale, pannello master, log
- Tema chiaro/scuro, toggle ispirazione
- CI GitHub Actions (test/typecheck/build) + release su tag `v*` (web, Tauri, APK)

---

Idee per espandere drasticamente il gestore di schede. Ogni voce indica **dove si innesta**
nell'architettura attuale: `packages/core` (regole), `packages/data-srd` (dati JSON),
`apps/web` (UI), `src-tauri` / Capacitor (piattaforme).

Priorità: **P0** = subito, alto valore/basso costo · **P1** = medio termine · **P2** = visions

---

## 1. Scheda personaggio (core + web)

- **P0** Point-buy / standard array / tiro 4d6-scarta il peggiore in creazione (`CreateForm`, `core/character.ts`)
- **P0** Inspiration come toggle cliccabile (già in dati, manca il bottone in UI)
- **P0** **Tiri della morte** (successi/fallimenti con click, reset a 1 PF o stabilizzato) — `core/rules/combat.ts` o nuovo `death-saves.ts`
- **P0** Livelli di **esaurimento** (1–6) al posto della singola condizione — scala effetti automatici
- **P0** Multiclasse con **prerequisiti** (es. 13 Int per il mago): warning in `applyLevelUp`
- **P1** Ritratto/immagine del PG (upload → IndexedDB, non localStorage)
- ✅ **P1** **Diario di sessione / note con timestamp** (log automatico: XP, level-up, danni subiti)
- ✅ **P1** Esportazione scheda in **PDF stampabile** (CSS print + `window.print()`)
- ✅ **P1** **Background come entità SRD** — `backgrounds.json` (13 background, skill + feature), selettore in creazione che applica le competenze, nome risolto in Panoramica
- ✅ **P2** Cronologia con **undo** (snapshot dello stato prima di ogni azione)

## 2. Incantesimi (core/spells + web)

- **P0** Mostra **bonus attacco incantesimo** e **CD TS incantesimo** (8 + prof + mod) in Panoramica
- **P0** Preparazione separata **per classe** (multiclasse) invece che globale
- **P0** **Tracciamento componenti materiali** (consumabili con cariche, es. "diamante worth 500gp")
- **P0** Ritual casting: lanzio come rituale senza slot (10 min extra)
- ✅ **P1** Upcast automatico del danno (tabella `higherLevel` numerica, es. `+1d6/slot`) e pokazarlo nel lancio
- ✅ **P1** Concentration tracker nel tab Combattimento (chi sta concentrando cosa, reminder TS Con)
- ✅ **P1** Liste incantesimo custom per PG ("i miei preferiti", filtri per scuola/livello già presenti)
- ✅ **P2** Pergamene e oggetti che lanciano incantesimi (charges) nell'inventario

## 3. Combattimento (core/combat + web)

- **P0** Initiative automatica = 1d20 + mod Des del PG (oggi è un tiro cieco)
- **P0** **Durata delle condizioni in round** (es. "stordito 2 round") con decremento automatico a ogni turno
- **P0** Quick-toggles **vantaggio/svantaggio** applicati al prossimo tiro del tira-dado
- **P1** **Statblock nemici custom** (nome, CA, HP, attaques con dado e bonus) salvabili in `data-srd`-like JSON e riutilizzabili
- **P1** Log dei tiri del combattimento (history persistente per round)
- **P1** Tracker PF di tutto il gruppo (party) lato master
- ✅ **P1** Aree/zone (cono/sfera/linea) con mesures in griglia — toggle "mostratemplate"
- **P2** Timer di turno, musik/ambient, mappa tattica minimale con token trascinabili

## 4. Inventario (core/inventory + web)

- **P0** **Ricerca e filtri** (per tipo, magico, equipaggiato) + ordinamento colonne
- **P0** Oggetti **consumabili con cariche/usi** (pozioni, munizioni, batterie di bacchette)
- **P0** **Contenitori** (zaino dentro zaino) con peso ricorsivo
- **P1** Slot equipaggiamento standard (testa, amuleto, anelli x2, armatura, scudo, 2 mani...) con validazione equip
- ✅ **P1** Rarità e valore singamente, filtro per rarità, totale del tesoro
- ✅ **P2** Crafting/ricette, transactions con PNG (compra/vendi con calcolo resto)

## 5. Contenuti custom — editor avanzato (il cuore della "drastica" espansione)

- **P0** Editor UI completo per **classi** (form strutturato al posto del JSON a mano) + anteprima progressione
- **P0** Editor per **archetipi, razze, talenti, background, nemici (statblock)**
- **P0** **Mini-DSL degli effetti** interpretato dal core: `+1 CA`, `advantage: saves vs magic`, `+1d6 fire damage`, `proficiency: skill stealth`... (`core/rules/effects.ts` nuovo, `derived.ts` lo applica)
- **P1** **Pacchetti custom esportabili/importabili** (un file `.5epack` JSON con tutto: classi, incantesimi, nemici) — share tra giocatori
- **P1** Validazione "simula il personaggio" (test automatico che un PG custom sale di livello senza errori fino al 20)
- ✅ **P2** Editor di incantesimi con preview del danno medio e confronto con il baseline SRD

## 6. Campagna / strumenti master (nuovo `packages/campaign`?)

- **P0** **Multi-personaggio**: più schede nella stessa app, switch rápido (party)
- **P0** **DM screen**: vista compatta con PG, PF, CA, TS passivi, condizioni — per il master
- ✅ **P1** Inventario di gruppo condiviso + tesoreria di gruppo
- ✅ **P1** Assegnazione XP di sessione a tutta la party + note di sessione condivise
- ✅ **P2** Generatore casuale (nomi, incontri, tesori) con tabelle in JSON

## 7. Dati e sync

- **P0** Passare da localStorage a **IndexedDB (Dexie)** — più capiente, query, backup più solidi
- **P0** **Import/export dell'intera libreria** (tutte le schede + custom) in un file
- **P1** **Sync cloud opzionale** (Supabase/Firebase) con login, multi-dispositivo, conflitto-last-write
- **P1** Versionamento schede (snapshot automatici giornalieri)
- **P2** Import da **D&D Beyond** (parsing del JSON esportato) — solo i propri dati, nel rispetto del copyright

## 8. Piattaforme e release

- **P0** CI **GitHub Actions**: su ogni push → test + typecheck + build web; su tag `vX.Y.Z` → build Tauri (Linux/Windows/macOS) + APK Android + allega alla release
- **P1** Firma/notarizzazione pacchetti desktop (macOS, Windows)
- **P1** PWA completa offline (già service worker base: migliorare con Workbox)
- **P2** iOS via Capacitor (stesso codice), notifiche push (promemoria sessione)
- ✅ **Build Android ottimizzata (AGP 9 + R8 full mode)** (v0.2.12): `patch_android.py` porta AGP 9.0.1 + Gradle 9.1, `android.enableR8.fullMode=true`, `android.r8.optimizedResourceShrinking=true`, `proguard-android-optimize.txt` nel modulo app + opt-out `android.r8.proguardAndroidTxt.disallowed=false` per i moduli Capacitor 7 (AGP 9 ha rimosso `proguard-android.txt`); nuovo job `android` in `ci.yml` valida `assembleDebug bundleRelease` a ogni push di main, prima di ogni tag

## 9. UX e accessibilità (apps/web)

- **P0** **Tema chiaro/scuro** (CSS variables già pronte in `styles.css`)
- **P0** i18n **IT/EN** (tutti i testi in file `locales/`)
- ✅ **P1** Scorciatoie da tastiera, comandi rapidi (cmd-K palette)
- **P1** Animazioni tiro dado, suoni opzionali
- ✅ **P2** Accessibilità completa (screen reader, contrasto WCAG, riduzione movimento)

## 10. Qualità

- **P1** Test e2e con **Playwright** (flusso: crea PG → XP → level-up → lancia incantesimo)
- **P1** Copertura core > 90% (oggi 39 test unit)
- ✅ **P2** Performance: virtualizzazione liste lunghe (grimorio 100+ incantesimi), code-splitting per tab

---

## Quick wins (questa settimana)

1. Toggle inspiration + tiro morte con click (P0)
2. Bonus/CD incantesimo in Panoramica (P0)
3. Initiative automatica dal Des (P0)
4. Tema chiaro (P0)
5. i18n IT/EN base (P0)
6. Ricerca in inventario e grimorio (P0)

## Visione

"Il gestore di schede che non ti fa più aprire il manuale": ogni regola in un file JSON
validato, ogni effetto interpretato dal core, custom pack condivisibili, party sync,
DM screen — su web, desktop e telefono, offline-first.

---

## 🎯 Backlog 100 — 100 feature in 10 lotti da 10 (dic 2026)

Ogni lotto si implementa con test + typecheck + CI verde su main prima di passare al
successivo; le voci già presenti sono marcate ✅. Ordine proposé: si parte dal Lotto 1
(scheda & creazione) salvo diversa indicazione.

### Lotto 1 — Scheda & creazione (1–10) ✅ completato (v0.2.12)
1. ✅ Point-buy / standard array / tiro 4d6-scarta il peggiore in creazione (`CreateForm`, `generateAbilityScores`) — già presente, verificato
2. ✅ Toggle **Inspiration** cliccabile in scheda (bottone in Panoramica) — già presente, verificato
3. ✅ **Tiri della morte** con click + nuovi bottoni **Stabilizza** (`stabilize`) e **Reset** (`resetDeathSaves`); il **riposo lungo ora stabilizza** — test `death-saves.test.ts`
4. ✅ Livelli di **esaurimento** 1–6 con scala di effetti automatici (`exhaustionEffects` applicato in derived/combat/campaign) — già presente, verificato
5. ✅ **Multiclasse con prerequisiti** (`multiclassPrereq`/`multiclassPrereqAny` in tutti i dati classi + warning in `applyLevelUp`, errori mostrati nel LevelUpDialog) — già presente, verificato
6. ✅ Upload **ritratto PG** da file → canvas 256px → dataURL → IndexedDB (Overview `uploadPortrait`) — già presente, verificato
7. ✅ **Esporta/importa l'intera libreria** in `5emanager-libreria.5elib` (schede + contenuti custom, merge per id; su desktop salva via Tauri `save_text_file`)
8. ✅ Ordinamento schede in Home per ultima modifica / nome / livello (persistito `dnd5e.homeSort.v1`, `homeSort.ts` + test)
9. ✅ Scheda **preferita** (pin) in cima in Home (`pinned` nello store, `togglePin`, bordo accent2 + badge pin)
10. ✅ Duplica scheda anche da Home con scelta del nome (`duplicateSheet(id, name?)`, non cambia la scheda attiva) — test `store-pin-dup.test.tsx`

### Lotto 2 — Incantesimi (11–20) ✅ completato (v0.2.12)
11. ✅ **Bonus attacco incantesimo** e **CD TS** in Panoramica (tag per classe, `spellcastingInfoAll`) — già presente, verificato
12. ✅ Preparazione incantesimi **per classe** (`spellsPreparedByClass`, select della classe nel prepare) — già presente, verificato
13. ✅ **Componenti materiali** consumati dall'inventario al lancio (`consumeMaterialComponent`: cariche o quantità, warning se mancanti) — già presente, verificato
14. ✅ **Ritual casting** come rituale senza slot (+10 min) — già presente, verificato
15. ✅ Filtro grimorio per **livello, scuola e classe** (select dedicate, `spellFilter.ts` + test)
16. ✅ Ricerca nel grimorio su **nome + descrizione** (`filterSpells`, testata)
17. ✅ Incantesimi **preferiti** (⭐ per PG + filtro "solo preferiti") — già presente, verificato
18. ✅ Scelta dello **slot al lancio** con preview upcast (`upcastExtraDice`) — già presente, verificato
19. ✅ Elenco "prepara: …" per classe in cima al tab Incantesimi — già presente, verificato
20. ✅ Slot +/- rapidi: in SpellsTab (per livello, `adjustSpellSlot` nel core) e riga compatta in Panoramica

### Lotto 3 — Combattimento & tira-dado (21–30) ✅ completato (v0.2.12)
21. ✅ **Initiative automatica** = 1d20 + mod Des (`combat.ts`, sia addCombatant sia reroll) — già presente, verificato
22. ✅ **Durata condizioni in round** con decremento automatico in `nextTurn` (`conditionRounds`) — già presente, verificato
23. ✅ Vantaggio/svantaggio nel tira-dado (select adv/disadv applicato al tiro) — già presente, verificato
24. ✅ Storico tiri con **breakdown** ([dadi] scartati + mod → totale) — già presente, verificato
25. ✅ **Selezione multipla PG** nel pannello master: checkbox per giocatore + toolbar con importo e −PF/+PF ai selezionati (loop `masterDamage`/`masterHeal`)
26. ✅ **Round** visibile negli header (Campagna + Combattimento locale) e marker nel log esportato — già presente, verificato
27. ✅ **Timer di turno** (countdown che riparte da `turnStartedAt`) + **beep** opzionale all'inizio del tuo turno (`dnd5e.turnSound`) — già presente, verificato
28. ✅ **Nemici custom**: editor in CustomTab + fix `loadCustom` che ora carica `enemies` e `fightingStyles` nel registry (test `custom-enemies.test.tsx`)
29. ✅ Beep + tag turno al PG attivo al cambio turno — già presente, verificato
30. ✅ Template aree (cono/sfera/linea) piazzabili dal combattimento con misura in celle (`setTemplate` + `TemplateView`) — già presente, verificato

### Lotto 4 — Inventario (31–40) ✅ completato (v0.2.12)
31. ✅ **Ricerca e filtri** inventario (testo, tipo, magico, equipaggiato, rarità) + ordinamento (nome/tipo/peso/qtà) — già presenti, verificati
32. ✅ **Cariche −/+ per oggetto** (`useCharge`/`rechargeItem`/`setCharges`) — già presenti, verificati
33. ✅ **Contenitori** (zaino dentro zaino, `moveItemToContainer` + peso ricorsivo `itemTreeWeight`) — già presenti, verificati
34. ✅ **Slot equipaggiamento** (`EQUIP_SLOTS`, `setItemSlot`, warning conflitti `equipConflicts`) — già presenti, verificati
35. ✅ **Barra di carico** in Inventario (riempimento vs trascinamento, colori normale/impedito/sovraccarico + soglie in chiaro)
36. ✅ **"Usa oggetto" con effetto**: `useEffect` su `InventoryItem` (cura/danno/PF temp, dado o valore) + `useItem` nel core (spende carica/quantità, diario) + bottone "Usa" in riga e campi nel form — test `inventory-use.test.ts`
37. ✅ **Trasferisci oggetto tra PG** in campagna: azione `transferItem` (solo master, evento loggato) + widget da/a/oggetto nel pannello master
38. ✅ Denaro: breakdown per denominazione + totale in rame (`currencyToCopper`) — già presente, verificato
39. ✅ Filtri rapidi magico/equipaggiato (select sì/no) — già presenti, verificati
40. ✅ **Esporta inventario in Markdown e CSV** (`inventoryExport.ts`: tabella con tutte le colonne, riepilogo peso/monete/tesoro; testato)

### Lotto 5 — Mappa & strumenti master (41–50) ✅ completato (v0.2.12)
41. ✅ Griglia: select 5 ft / 10 ft / off + selettore colore linee (`setMapGrid`, `map.gridFt`/`gridColor`)
42. ✅ Zoom rotella centrato sul cursore (già presente) + **tasti/bottoni + e −** e reset vista (`zoomBy`)
43. ✅ **Ping sulla mappa**: modalità ping, click = ping lampeggiante 4 s per tutti (`addPing`, azione `pingMap` per tutti, cap 20)
44. ✅ **Sfondo mappa da URL o da file** (upload → downscale 1024px → dataURL; `setMapBg`, azione `setMapBg` solo master)
45. ✅ **Penna del master** sopra la mappa: tratti colorati condivisi (`addStroke`/`clearStrokes`, cap 100, azioni `drawStroke`/`clearStrokes`)
46. ✅ **Cronometro di sessione** in Campagna (avvia/pausa/azzera, persistito in `dnd5e.chrono.v1`)
47. ✅ **Note private del master** (`campaign.masterNotes`, azione `setMasterNotes`): il server le manda SOLO al master nello `state` (test `master-notes.test.ts`); in P2P LAN restano nel relay locale
48. ✅ Incontro casuale rapido con popolamento nemici — già presente, verificato
49. ✅ Riordino manuale ordine di turno: bottoni ↑/↓ per riga (`reorderCombatants`, azione `reorderCombat` solo master)
50. ✅ Nascondi/mostra singolo token ai giocatori: occhio per riga (`setTokenHidden`, azione `setTokenHidden`); i giocatori non renderizzano il token, il master lo vede semitrasparente

Test: `packages/core/test/map-features.test.ts` (9) + `packages/server/test/master-notes.test.ts` (1)

### Lotto 6 — Multiplayer & server (51–60) ✅ completato (v0.2.12)
51. ✅ Chat con **mini-markdown** (`md.tsx`: **grassetto**, *corsivo*, `codice`, ~~barrato~~ — solo nodi React, niente HTML/XSS; test `md.test.ts`)
52. ✅ **Reazioni emoji** ai messaggi (6 preset 👍❤️😂😮🎉😢 con conteggio, toggle `reactChat`, cap 8 emoji/msg — test core)
53. ✅ **Sussurri** (`whisper`, `ChatMessage.toId`): il server manda il messaggio solo a mittente, destinatario e master (test `whisper.test.ts`); tag 🤫 in chat + selettore destinatario nell'input
54. ✅ Stato **AFK** (`setAfk`, toggle 😴) in party strip e pannello master
55. ✅ Espulsione manuale anche da offline (`kickPlayer` agisce su tutta la lista, grace incluso) — già presente, verificato
56. ✅ **Trasferimento master** (`transferMaster`, solo master, evento nel log) + bottone 👑 Promuovi nel pannello master
57. ✅ Campagna in **pausa** (`setPaused`, solo master): blocca le azioni dei giocatori (chat/reazioni/AFK consentite) + banner per tutti + bottone ⏸/▶ nel pannello master — test core
58. ✅ **Copia link invito** (deep link 5ELAN: e codice breve) con bottone copia accanto al QR
59. ✅ /admin: statistiche ora con **WS attivi, RAM (heap MB), totale req HTTP** oltre a uptime/campagne/account/schede/pending
60. ✅ **Rate limit chat lato server**: max 8 messaggi (chat+sussurri) ogni 10 s per connessione, poi errore "Troppe chat" — test `whisper.test.ts`

### Lotto 7 — Contenuti custom & editor (61–70) ✅ completato (v0.2.15-dev)
61. [✅] Editor UI **classi** (form strutturato) + anteprima progressione liv 1–20
62. [✅] Editor **archetipi / razze / talenti / background**
63. [✅] Editor **nemici** (statblock) con preview
64. [✅] **Mini-DSL degli effetti** interpretato dal core (`+1 CA`, `advantage: saves vs magic`, `+1d6 fire damage`, `proficiency: skill stealth`...)
65. [✅] Pacchetti **`.5epack`** esportabili/importabili (classi + incantesimi + nemici + oggetti)
66. [✅] Validazione "**simula il PG**": test automatico che sale di livello fino al 20 senza errori
67. [✅] Editor incantesimi: **duplica da esistente** + confronto danno medio vs baseline SRD
68. [✅] Editor oggetti con scelta icona dal set interno
69. [✅] Preset dimensioni mappa comuni (20×20, 30×30, 40×30...) nel setup mappa
70. [✅] Libreria custom: filtro per tipo + ricerca globale

### Lotto 8 — Dati, sync & storage (71–80) ✅ completato (v0.2.15-dev)
71. [✅] Storage **interamente su IndexedDB** (anche UI settings e macro), localStorage solo come migrazione
72. [✅] Formato export singola scheda con **versione del formato** + import con validazione
73. [✅] Versionamento schede: snapshot **giornalieri** automatici (oltre a 1/ora)
74. [✅] **Diff** tra versioni prima del ripristino (cosa cambia campo per campo)
75. [✅] Sync campagne sull'account (oltre alle schede) per ritrovarle su altri dispositivi
76. [✅] Stessa sessione su **2 tab** con sync live via BroadcastChannel
77. [✅] Import D&D Beyond **avanzato** (equipaggiamento, incantesimi, PF)
78. [✅] Import da **altri tool** (XML/JSON di exportación propri: FightClub, CritterDB)
79. [✅] **Backup automatico** periodico in download (ogni N giorni, file `.5ebackup`)
80. [✅] **Ricerca globale** (cmd-K) su schede, incantesimi, oggetti, regole, voci diario

### Lotto 9 — UX, accessibilità & qualità (81–90) ✅ completato (v0.2.15-dev)
81. [✅] Tema **alto contrasto** WCAG AAA
82. [✅] Toggle manuale **riduci animazioni** (oltre a prefers-reduced-motion)
83. [✅] Dimensione **testo base** regolabile (A−/A+, oltre allo zoom UI 85–125%)
84. [✅] Navigazione mappa **da tastiera** (tab sui token, frecce per muovere il token attivo)
85. [✅] Annuncio **aria-live** nel tira-dado ("tiro 1d20+3 = 17")
86. [✅] Selettore colori con **contrasto calcolato** automatico (testo leggibile su accent)
87. [✅] Layout **compatto / riempitivo** toggle
88. [✅] Paletta cmd-K ampliata (vai a…, crea…, tira…)
89. [✅] **Tour guidato** al primo avvio (onboarding a step)
90. [✅] Tooltip "?" sulle meccaniche (es. perché CA = 10 + Des + armatura)

### Lotto 10 — Piattaforme, distribuzione & polish (91–100) ✅ completato (v0.2.15-dev)
91. [✅] Notifiche **push server** per i promemoria (oltre a quelle locali PWA)
92. [✅] Firma/notarizzazione **macOS + Windows** (pkg/msi firmati)
93. [✅] Auto-update **desktop** via GitHub releases (Tauri updater — solo desktop, mai APK/AAB su Play)
94. [✅] Pubblicazione su **Flathub** (repo OSTree ora firmabile GPG)
95. [✅] Manifest **winget / Chocolatey** per Windows
96. [✅] **Homebrew cask** per macOS
97. [✅] Immagine Docker **multi-arch** (amd64 + arm64) su ghcr
98. [✅] AppImage con **zsync** per update incrementali
99. [✅] Badge versione in-app con link al CHANGELOG
100. [✅] Pagina **"Novità"** in-app navigabile (storico delle news, non solo il dialog al cambio versione)

## 🎯 Backlog 200 — 100 nuove feature in 10 lotti da 10 (dic 2026, bozza)

In gran parte feature **nuove**; alcune voci sono **miglioramenti di feature esistenti**
(segnalati con 🔄). Stessa regola del Backlog 100: ogni lotto si implementa con test +
typecheck + CI verde su main prima del successivo.

### Lotto 1 — Scheda & progressione (101–110) ✅ completato (v0.2.15-dev)
101. ✅ Storico modifiche per caratteristica (audit log con valore precedente/nuovo e causa)
102. ✅ 🔄 PF massimi al 1° livello: dado vita massimo invece della media (house-rule)
103. ✅ 🔄 Conteggio automatico sintonizzazione: oggetti magici attunati vs limite 3 con warning
104. ✅ Velocità alternativa (volo/nuoto/scalata) calcolata dall'equipaggiamento e dai tratti
105. ✅ Sensi speciali (scurovisione, visione nel buio, tremorsense...) con raggio visibile in scheda
106. ✅ Resistenze / vulnerabilità / immunità (danni e condizioni) con badge in Panoramica e filtroCombattimento
107. ✅ 🔄 Competenze (skills) con bonus calcolato e flag proficiency/expertise in un'unica tabella
108. ✅ 🔄 Background completo in scheda: tratti, legame, difetto, ideali editabili
109. ✅ Allineamento e tratti di personalità editabili in scheda
110. ✅ Note rapide di sessione per PG con timestamp (visibili solo al proprietario)

### Lotto 2 — Incantesimi avanzati (111–120) ✅ completato (v0.2.15-dev)
111. ✅ 🔄 Ripristino slot distinguer per riposo breve vs lungo secondo la classe
112. ✅ 🔄 Tracker di concentration: lanciare un incantesimo con concentration imposta il flag; danno subito → tiro COS CD 10 automatico
113. ✅ Suggerimento automatico di upcast (danno/turni extra per slot superiore)
114. ✅ Incantesimi "sempre preparati" (dominio, initiation) esclusi dal conteggiodaily
115. ✅ Lista incantesimi di reazione (counterspell, shield...) con trigger visibile in combattimento
116. ✅ 🔄 Pergamene/bacchette: cariche tracciate separatamente dall'oggetto
117. ✅ Macro "tira + lancia": dado di attacco e incantesimo in un click
118. ✅ Esporta grimorio in PDF (stile scheda)
119. ✅ 🔄 Filtro grimorio per tipo di azione (azione / bonus / reazione)
120. ✅ 🔄 Checklist componenti V/S/M con evidenziazione di quelli mancanti dall'inventario

### Lotto 3 — Combattimento avanzato (121–130) ✅ completato (v0.2.15-dev)
121. ✅ Azioni bonus e reazioni tracciate per turno (spunte con reset automatico in `nextTurn`)
122. ✅ Multiattacco automatico dal bonus di attacco (numero di attacchi)
123. ✅ Copertura mezza / tre quarti / totale con modificatore CA selezionabile
124. ✅ Sorpresa: round di sorpresa con relativa appliazione di effetti
125. ✅ Mark "attacco di opportunità" sul token quando un nemico si muove
126. ✅ Danno da caduta automatico (1d6 ogni 20 ft) al movimento verticale
127. ✅ Azione "aiutare" (help): vantaggio al prossimo tiro dell'alleato
128. ✅ Stabilizzare/curare alleato con tiro di Medicina CD 10 tracciato
129. ✅ Disimpegnarsi (disengage) marcato con vantaggio ai tiri di opportunità nemici
130. ✅ 🔄 Export del log di combattimento in Markdown con intestazione round per round

### Lotto 4 — Mappa & strumenti master (131–140) ✅ completato (v0.2.15-dev)
131. ✅ 🔄 Riordino ordine di turno con drag & drop sulle righe
132. ✅ Fog of war semplice: aree nere che il master rivela con pennello
133. ✅ 🔄 Righello multi-tratto: misura accumulata su più segmenti
134. ✅ Token di taglia multipla (Grande 2×2, Enorme 3×3, Colossale 4×4)
135. ✅ Condizioni visibili come badge colorati direttamente sul token in mappa
136. ✅ Aura/emanazione: raggio colorato attorno al token (es. aura di paladino)
137. ✅ Ping multipli con colori diversi per giocatore
138. ✅ Griglia esagonale (flat-top / pointy-top) oltre a quella quadrata
139. ✅ 🔄 Importa mappa da file con scala impostabile (ft per pixel) oltre all'URL
140. ✅ Salvataggio preset di vista mappa (zoom + centro) riapplicabili con un click

### Lotto 5 — Multiplayer & server (141–150) ✅ completato (v0.2.15-dev)
141. ✅ 🔄 Riconnessione automatica con resume della campagna (già in parte: completarla con stato战斗 preservato)
142. ✅ "Alza la mano" per i giocatori con indicatore nella party strip
143. ✅ Votazione rapida sì/no in chat con conteggio live
144. ✅ Condivisione file in chat (upload con limite di dimensione, anteprima immagini)
145. ✅ Storico accessi alla campagna (chi è entrato, quando, da quale IP)
146. ✅ 🔄 Snapshot della campagna scaricabile dal pannello master (.5ecampaign)
147. ✅ Timer di pausa con votazione di tutti i giocatori
148. ✅ Menzioni @nome in chat con notifica al giocatore menzionato
149. ✅ Colore personalizzato per il nome di ciascun giocatore in chat e party strip
150. ✅ 🔄 Backup automatico delle campagne sul server a intervalli regolari

### Lotto 6 — Contenuti custom & editor (151–160) ✅ completato (v0.2.15-dev)
151. ✅ Editor razze con geração automatica dei tratti dal template
152. ✅ 🔄 Editor sottoclassi con anteprima progressione per livello
153. ✅ Spell list custom assegnabile a una classe homebrew
154. ✅ Lint delle regole homebrew: warning su bilanciamento (danno medio vs SRD, CA anomala)
155. ✅ 🔄 Import .5epack con risoluzione conflitti (sostituisci / tieni entrambi / salta)
156. ✅ Batch edit: modifica lo stesso campo su più contenuti custom selezionati
157. ✅ 🔄 Ricerca globale nei contenuti custom (cmd-K esteso)
158. ✅ Tag per contenuti custom con filtro nella libreria
159. ✅ Anteprima statblock stile PDF per nemici e PG
160. ✅ Versionamento dei pacchetti .5epack (v1, v2... con changelog interno)

### Lotto 7 — Dati, export & backup (161–170)
161. ✅ Export campagna completa (stato master + giocatori) in .5ecampaign
162. ✅ Import .5ecampaign con validazione e anteprima del diff
163. ✅ QR code per esportare/importare una singola scheda tra dispositivi
164. ✅ Sync selettivo: scegli quali schede sincronizzare sull'account
165. ✅ Backup crittografato con passphrase (AES-GCM) esportabile in .5ebackup
166. ✅ 🔄 Backup automatico crittografato sul server oltre a quello locale
167. ✅ Export compresso (gzip) per libreria e campagne grandi
168. ✅ Import con dry-run: anteprima di cosa verrebbe creato/modificato prima di confermare
169. ✅ Migrazione automatica dai vecchi formati di export
170. ✅ Checksum di integrità (SHA-256) su ogni file importato

### Lotto 8 — UX, accessibilità & qualità (171–180)
171. ✅ 🔄 Command palette con ricerca fuzzy e comandi recenti in cima
172. ✅ Tema scuro programmato (es. automatico dopo il tramonto)
173. ✅ Scorciatoie da tastiera personalizzabili (mappa tasti in impostazioni)
174. ✅ 🔄 Geste touch: swipe sinistra/destra per cambiare tab
175. ✅ Split view: scheda e grimorio affiancati su schermi larghi
176. ✅ Modalità fullscreen (F11) senza chrome del browser
177. ✅ 🔄 Stampa diretta della scheda (stampa/PDF dal browser) con layout ottimizzato
178. ✅ Font per dislessia (OpenDyslexic) come opzione tipografica
179. ✅ Palette per daltonismo (deuteranopia / protanopia / tritanopia)
180. ✅ Notifiche desktop (Web Notification) per l'inizio del proprio turno in multiplayer

### Lotto 9 — Piattaforme & distribuzione (181–190)
181. ✅ 🔄 Flatpak: finestra che appare con `--device=dri` + `WEBKIT_DISABLE_DMABUF_RENDERER=1` (v0.2.14)
182. ✅ 🔄 AUR: publish automatica della nuova versione a ogni release
183. ✅ Winget: auto-submit della PR su winget-pkgs via CI
184. ✅ Pacchetto macOS DMG (oltre all'AppImage)
185. ✅ Pacchetto MSIX per Microsoft Store (Windows)
186. ✅ CI per build iOS (Capacitor) con TestFlight
187. ✅ APK split per ABI (arm64-v8a / armeabi-v7a): split condizionale `-PabiSplit` in `app/build.gradle` (patch_android.py) — in CI l'APK release si builda con `-PabiSplit` (app.apk universale + app-arm64-v8a.apk + app-armeabi-v7a.apk), l'AAB resta senza split in build separato (issue AGP 402800800 aggirato); test in `android-patch.test.ts`
188. ✅ PWA: prompt di installazione personalizzato al posto di quello del browser
189. ✅ Deep link 5ELAN: condivisibile anche dalla web app (share sheet)
190. ✅ 🔄 Controllo versione all'avvio e ogni 6h con banner non invasivo

### Lotto 10 — Motore regole, house-rules & qualità (191–200)
191. ✅ House-rule: tiri del master visibili a tutti (no tiri nascosti)
192. ✅ House-rule: crítico sempre al 20 naturale
193. ✅ House-rule: massimo al dado vita al 1° livello
194. ✅ House-rule: point-buy esteso (32 punti)
195. ✅ Variante: bonus di competenza = 2 + metà del livello (progressione epica)
196. ✅ Variante: armatura come riduzione del danno (DR) invece che CA
197. ✅ Variante: background concede 2 competenze automaticamente
198. ✅ Property-based tests sul level-up (generazione casuale di PG fino al 20)
199. ✅ Budget di dimensione del bundle in CI (fallisce se il bundle cresce troppo)
200. ✅ Video tutorial integrati nella guida in-app (embed con playlist tematica)
