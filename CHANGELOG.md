# Changelog

Tutte le versioni notevoli di 5e Manager. Il formato segue [Keep a Changelog](https://keepachangelog.com/it/1.1.0/); le novità vengono mostrate anche in-app al cambio di versione (`apps/web/src/news.ts`).

## [Unreleased]

## [0.2.18] — 2026-12-07
- **Fix Flatpak "non si apre"**: `WEBKIT_DISABLE_COMPOSITING_MODE=1` nei finish-args del manifest — su runtime 24.08 (WebKitGTK 2.46+) su alcuni driver il solo `WEBKIT_DISABLE_DMABUF_RENDERER` non basta e la finestra restava nera/assente. Docs FLATPAK.md aggiornate con i comandi diagnostici (`flatpak run`, `flatpak info`).

## [0.2.18-dev] — branch `vibe/sviluppo-0d3ec1`
- **PF temporanei visibili nella barra HP**: segmento ad accent2 oltre i PF attuali (cappato al 100%) in `HpBar` e nella barra di Panoramica, e nelle barre dei giocatori in Campagna online; test `hpbar-temp.test.tsx`
- **Polish UI**: hover sui segmenti non attivi dei controlli segmentati, tracking leggero sui bottoni primary
- **Roadmap 187 ✅ — APK split per ABI**: split condizionale `-PabiSplit` in `app/build.gradle` via `patch_android.py`; in CI l'APK release produce `app.apk` (universale) + `app-arm64-v8a.apk` + `app-armeabi-v7a.apk` in build separato dall'AAB (issue AGP 402800800 aggirato); artifact e release GitHub aggiornati; test di patch + idempotenza
- Test: suite package 395 verdi, suite web 109 verdi (inclusi 4 nuovi), typecheck OK

## [0.2.17] — branch `vibe/graphic-rework-0d3ec1`
- **Rework grafico sperimentale** (solo variabili di tema: funziona su dark, light, alto contrasto e palette daltonismo):
  - 3 nuove palette complete: **Mezzanotte** (indaco/luna), **Brace** (brace/arancione) e **Smeraldo** (foresta/oro), chacune con variante scura e chiara;
  - titoli display con gradiente accento→accent2 e glow morbido (`h1`, titolo Home);
  - sfondo con doppio bagliore (accento in alto, accent2 in basso) + vignetta + grana su entrambi i temi;
  - header in vetro più marcato con hairline ad accento; card con bordo superiore da 3px, hover che solleva di 3px con glow; tab in contenitore a pill;
  - bottone primary con riflesso che scorre in hover; input con superficie rialzata e anello focus; modali con alone ad accento; hero Home stile poster;
  - identita' "placca incisa": bottoni con bordo inferiore spesso che si comprime al click, titoli display maiuscoli con gradiente, sigillo d20 watermark ruotante nella Home, testate tabella con velo ad accento;
  - fase 3: caratteristiche dentro medaglioni incisi, riquadro plaquette per il dado, barretta laterale ad accento sulle righe tabella in hover, rombo ad accent2 nei tag, bottoni grandi in capitoline, anello ad accento sui ritratti in hover.

## [0.2.16] — 2026-12-03
- **Rework UI completo**: gerarchia visiva e stati interattivi coerenti su tutta l'app, solo tramite variabili di tema (funziona su dark, light e palette daltonismo):
  - sfondo con bagliore superiore ad accento, header "vetro smerigliato" (blur + ombra) quando sticky;
  - card con gradiente morbido, bordo superiore ad accento e hover che le "solleva";
  - bottoni con glow in hover, pressione in active e anello `focus-visible` per la tastiera; primary con glow più intenso;
  - input/select/textarea con anello di focus ad accento; tab attive a pill con gradiente e ombra; tag arrotondati; controlli segmentati in "scanalatura"; modali con bordo superiore ad accento;
  - rispetto di `prefers-reduced-motion` e del toggle animazioni off.
- Fix: icone "candy" nei titoli delle card di nuovo centrate — il margine dell'icona veniva applicato anche all'SVG interno alla tile, spostando il glifo di 3px a sinistra.

## [0.2.15] — 2026-12-02
- **Backlog 200 — 100 feature in 10 lotti da 10** (tutti completati, 28 nuovi test, suite 395 verdi):
  - Lotto 1 (scheda): storico modifiche caratteristiche, house-rule PF massimi, avviso limite sintonizzazione, velocità alternative, sensi speciali, resistenze/vulnerabilità/immunità, personalità e tratto di background in Panoramica
  - Lotto 2 (incantesimi): slot di patto recuperati al riposo breve, CD concentration su danno, suggerimento upcast, filtro per tipo di azione, componenti materiali mancanti
  - Lotto 3 (combattimento): multiattacco da BAB, copertura, round di sorpresa, danno da caduta, azione "aiutare", disengage, export log in Markdown
  - Lotto 4 (mappa): taglie token 2×2–4×4, aura/emanazioni, griglia esagonale, scala sfondo, misura multi-tratto, ping colorati, preset vista, fog of war testata
  - Lotto 5 (multiplayer): mano alzata, votazioni sì/no, access log, export/import campagna `.5ecampaign`, menzioni @nome, colore giocatore
  - Lotto 6 (custom): lint bilanciamento, merge `.5epack` con résolution conflitti, batch edit, tag
  - Lotto 7 (dati): backup crittografato AES-GCM (`.5ebackup`), checksum SHA-256
  - Lotto 8 (UX): fuzzy search nella palette comandi, palette per daltonismo (deuteranopia/protanopia/tritanopia)
  - Lotto 10 (regole): house-rules tiri master nascosti, danno max al 20, proficiency epico, armatura come DR
- Fix Flatpak: metainfo con versione corretta mostrata in GNOME Software (timbrata in CI a ogni tag).
- Nota: APK split per ABI (voce 187) posticipato — incompatibile con la build AAB corrente (issue AGP).

## [0.2.14] — 2026-12-02
- Fix Android (APK): la barra di navigazione di sistema non copre più i pulsanti in fondo anche a fondo scroll — safe-area bottom con minimo 48px quando il WebView non espone `env(safe-area-inset-bottom)` (main, footer, modali, toast, tour, promemoria).
- Fix: icone "candy" sempre centrate nella tile anche su WebView con `getBBox` in pixel (shift misurato ignorato se anomalo).
- Fix Flatpak: l'app si avviava ma non appariva nessuna finestra — aggiunto `--device=dri` e `WEBKIT_DISABLE_DMABUF_RENDERER=1` nel manifest (renderer DMA-BUF di WebKitGTK falliva nella sandbox).
- Docs: bozza del Backlog 200 (100 nuove feature in 10 lotti da 10) in `docs/ROADMAP.md`.

## [0.2.13] — 2026-12-01
- Fix Android: footer e overlay fissi (toast, tour) rispettano la safe-area: niente più pulsanti sotto la barra di navigazione di sistema.
- Fix: icone "candy" centrate automaticamente nella tile (misura del glifo reale via getBBox).

## [0.2.12] — 2026-12-01
- **Lotto 10/10 (piattaforme & polish)**: promemoria server con push WS alla scadenza (notifica su tutti i dispositivi loggati, `/api/reminders` + sweeper), auto-update desktop già attivo via GitHub releases (updater Rust, solo desktop — mai APK/AAB), AppImage `.zsync` per update incrementali, docker multi-arch (amd64+arm64), passi di firma Authenticode macOS/Windows in CI (attivati dai secret), manifest winget/Chocolatey e cask Homebrew in `packaging/`, checklist Flathub in `docs/FLATHUB.md`, badge versione nel footer con link a Release/CHANGELOG, pagina "Novità" navigabile con lo storico completo, e2e CI con retry su `playwright install`.
- **Lotto 9/10 (UX & accessibilità)**: palette alto contrasto WCAG AAA (anche su theme.js delle pagine statiche), dimensione testo A−/A+ (fattore `--ts` su tutti i font-size), layout compatto on/off, navigazione mappa da tastiera (Tab cicla i token, frecce muovono), annuncio aria-live del tira-dado, badge contrasto WCAG calcolato sui colori custom, tira-dado rapidi (d20/d12/d10/d8/d6/d4/d100/2d6) dalla palette Ctrl/Cmd+K con toast, tour guidato al primo avvio, tooltip "?" sulle meccaniche (CA, PF, Iniziativa, CD).
- **Lotto 8/10 (dati, sync & storage)**: export singola scheda `.5esheet` versionato (envelope v1 + validazione `validateCharacter` + compat legacy), snapshot giornaliera oltre a quella oraria, diff campo-per-campo fra versioni nella scheda, sync live fra 2 tab via BroadcastChannel, migrazione automatica localStorage→IndexedDB all'avvio, campagne collegate all'account server (`/api/campaigns`, riapertura senza password da Account), import D&D Beyond avanzato (PF, valuta, ispirazione, incantesimi conosciuti/preparati, equipaggiamento), import FightClub XML e CritterDB JSON come contenuti custom, backup automatico `.5ebackup` ogni 7 giorni + pulsante manuale, ricerca globale Ctrl/Cmd+K su schede, incantesimi, oggetti, armi e diario.
- **Lotto 7/10 (custom & editor)**: editor background custom, anteprima statblock nemico, feedback live del parse mini-DSL nel form talenti, pacchetto `.5epack` versionato (envelope v1, import con errori per-item e salto duplicati), duplica incantesimo da esistente + baseline danno medio calcolato dagli incantesimi SRD del livello, selettore icona dal set interno per incantesimi/armi/armature/nemici/talenti/background, preset mappa extra (20×20, 30×30, 40×30), filtro per tipo + ricerca nella libreria custom.

## [0.2.11] — 2026-12-01

### Aggiunto
- **Fog of war sulla mappa tattica** (solo master): modalità "Copri"/"Scopri" — trascina un rettangolo di celle per coprire/scoprire, "Pulisci nebbia" per azzerare. I giocatori vedono le celle coperte nere (token nascosti), il master vede un overlay semitrasparente. Stato in `combat.map.fog`, sincronizzato via WS/P2P, azioni `setFogRect`/`clearFog` + eventi.
- **Luce/visione dei token**: input "Luce" (celle) per ogni PG nel DM screen → cerchi tratteggiati sulla mappa; azione `setLight` (0 = spento, clamp 1–20).
- **Pin messaggi chat** (solo master): 📌 fixa un messaggio in cima alla chat di campagna (`campaign.pinned`, cap 20, azione `pinChat`).
- **Macro dadi nominate**: nel DiceRoller salva {nome, espressione} (max 30, validata con `isValidDice`, migra il vecchio formato), clicca la chip per tirare subito; `macros.ts` con test.
- **Esporta scheda in Markdown**: bottone in Panoramica → `.md` con statistiche, difesa, incantesimi, inventario, monete, note e diario (`sheetMd.ts`, testato). + **Esporta JSON singola scheda** e **Duplica scheda** (`duplicateCharacter` nel core: nuovo id, copia profonda).
- **Scala interfaccia** (accessibilità): slider 85–125% in Aspetto → `uiScale` in `dnd5e.ui.v1`, applicato come zoom CSS su `:root`, clampato in `loadUISettings`.
- **Barra PF colorata** (verde→giallo→rosso, `HpBar`) sotto i PF nel DM screen, tabella combattimento, striscia party e Panoramica; helper `hpColor`/`hpRatio` testati.
- **Filtro dello storico tiri** nel log di combattimento: chip tutti/attacchi/danni/initiative.
- **Build Android ottimizzata per il pre-launch report di Play**: AGP 9.0.1 + Gradle 9.1, R8 full mode (`android.enableR8.fullMode=true`), resource shrinking ottimizzato (`android.r8.optimizedResourceShrinking=true`), `proguard-android-optimize.txt` nel modulo app (repackaging delle classi + `mapping.txt` nell'AAB) e opt-out `android.r8.proguardAndroidTxt.disallowed=false` per i moduli Capacitor 7; nuovo job `android` in CI esegue `assembleDebug bundleRelease` a ogni push di main, così la toolchain si valida prima di ogni release.
- **Home più ordinata**: ordinamento delle schede locali per ultima modifica / nome / livello (persistito in `dnd5e.homeSort.v1`), **pin "preferita"** (scheda in cima con bordo e badge), **Duplica** direttamente dalla card con scelta del nome (`duplicateSheet` nello store: nuovo id, non cambia la scheda attiva); le card sono ora accessibili da tastiera (role=button + Invio/Spazio).
- **Tiri della morte completi**: oltre a successi/fallimenti con click, i bottoni **Stabilizza** (azzera i tiri della morte, resta a 0 PF e incosciente) e **Reset**; il **riposo lungo ora stabilizza** il PG. Test in `packages/core/test/death-saves.test.ts`.
- **Export libreria come `.5elib`**: stesso formato di prima, ma il file si chiama `5emanager-libreria.5elib` (anche su desktop via Tauri).
- **Grimorio con filtri completi**: ricerca su nome **e descrizione** + filtri per livello, scuola di magia (etichette IT/EN) e classe che può lanciare l'incantesimo (`spellFilter.ts`, testato).
- **Slot incantesimo +/- rapidi**: spendi/recupera uno slot per livello direttamente nel tab Incantesimi e in una riga compatta in Panoramica (`adjustSpellSlot` nel core, clamp 0..totale, testato).

### Corretto
- **Nemici custom non ricaricati**: `loadCustom` ora carica nel registry anche `enemies` e `fightingStyles` dei contenuti custom (prima salvati ma mai riletti, quindi invisibili al master); test `custom-enemies.test.tsx`.

### Aggiunto
- **Azioni di gruppo nel pannello master**: checkbox di selezione su ogni giocatore + toolbar con importo personalizzato e bottoni "−N PF / +N PF ai selezionati".
- **Inventario**: **barra di carico** visiva (con soglie normale/impedito/pesante/trascina), bottone **"Usa"** sugli oggetti con effetto (`useEffect`: cura/danno/PF temporanei con dado o valore, spende 1 carica/quantità e scrive nel diario — `useItem` nel core, testato), **esporta inventario in Markdown e CSV** (`inventoryExport.ts`, testato).
- **Trasferisci oggetto tra giocatori** in campagna: il master sposta un oggetto dall'inventario di un PG a un altro (azione `transferItem`, evento nel log di campagna, testato) con widget da/oggetto/a nel pannello master.
- **Mappa tattica potenziata**: griglia a scelta (5 ft / 10 ft / off) con colore personalizzabile, **sfondo da URL o da file immagine** (upload ridimensionato), **penna del master** (tratti condivisi, pulisci), **ping** lampeggianti sulla mappa per tutti, zoom con bottoni +/− oltre a rotella/pinch, **token nascosti** ai giocatori (occhio per riga, master li vede semitrasparenti) e **riordino manuale dell'ordine di turno** (↑/↓ per riga). Nuove azioni `setMapBg`/`setMapGrid`/`setTokenHidden`/`drawStroke`/`clearStrokes`/`pingMap`/`reorderCombat` nel core, test in `map-features.test.ts`.
- **Cronometro di sessione** in Campagna (avvia/pausa/azzera, persistito) e **note private del master** in campagna: il server le manda solo al master nello stato (test `master-notes.test.ts`); in P2P LAN restano nel relay locale.
- **Chat potenziata**: mini-markdown inline (grassetto/corsivo/codice/barrato, rendering sicuro senza HTML), **reazioni emoji** con conteggio, **sussurri privati** (il server li consegna solo a mittente, destinatario e master) e **rate limit anti-spam** (max 8 msg/10 s per connessione).
- **Campagna**: stato **AFK** visibile a tutti, **pausa** dal master (blocca le azioni dei giocatori, banner), **trasferimento del ruolo di master** a un altro giocatore e **copia rapida del link invito** (deep link + codice breve).
- **Pannello /admin**: statistiche ora con connessioni WS attive, RAM heap (MB) e totale richieste HTTP.

### Corretto
- **Mappa tattica che si muoveva col mouse**: il pan dello sfondo ora parte solo sulla vista zoomata e solo dopo aver trascinato oltre una soglia di 6 px (i click non spostano più nulla); il trascinamento di un token non attiva più il pan (stopPropagation). Hint aggiornato.
- **"Clona" delle schede pregen non funzionava**: `createSheet` + `selectSheet` nello stesso click sovrascrivevano lo stato con la closure stantia (`activeId` puntava a una scheda non presente in `sheets`): la vista restava su Home, `char` era null e lo stato corrotto veniva persistito. Ora `persist` accetta updater funzionali su un ref sincronizzato, quindi chiamate multiple nello stesso handler si compongono; test di regressione `apps/web/test/pregen-clone.test.tsx`.

### Aggiunto
- **Righello di misura sulla mappa tattica**: pulsante "Misura" — clicca (o trascina su) due celle e vedi la distanza in celle e piedi (movimento a re, 1 cella = 5 ft, helper `measureCells` nel core con test). La misura resta visibile finché non la cancelli; in modalità misura lo sfondo non fa pan.
- **Diario di sessione tipizzato**: ogni voce ha un tipo (`sessione`, `combattimento`, `nota`, `ricompensa`, `level-up`, `altro`) con badge icona in scheda, selettore del tipo in fase di scrittura e filtro per tipo. Le voci automatiche prendono il tipo giusto (XP → ricompensa, danni/cure/tsm/incantesimi → combattimento, level-up → level-up, riposo breve → sessione); le vecchie voci senza tipo restano valide.
- **Promemoria di campagna gestiti dal master**: il master imposta un promemoria (data/ora + testo) per ogni giocatore, può sospenderlo/riattivarlo o eliminarlo; il giocatore vede i propri promemoria, con banner e notifica di sistema alla scadenza, e può segnarli come visti. Sincronizzati via WS a tutta la campagna e salvati dal server.
- **Log eventi di campagna con timestamp**: le azioni rilevanti (combattimento, XP/PF del master, espulsioni/blocchi/segnalazioni, promemoria, uscite) vengono registrate in `campaign.events` con timestamp ISO (cap 300).
- **Esporta diario di campagna in Markdown**: note di sessione, eventi e chat con timestamp, log di combattimento e statistiche in un file `.md`.
- **Condizioni con durata in round configurabile** dal selettore in combattimento (prima era fissata a 2 round).

## [0.2.10] — 2026-11-29

### Aggiunto
- **Upload automatico dell'AAB su Play a ogni release**: job `play-upload` in `.github/workflows/release.yml` + `scripts/play-upload.mjs` (Play Developer API v3 hand-rolled: JWT RS256 via `node:crypto`, nessuna dipendenza nuova). Usa il secret `PLAY_SERVICE_ACCOUNT_JSON`; traccia di default `closed` (test chiusi, overridabile con la repository variable `PLAY_TRACK`), package overridabile con `PLAY_PACKAGE_NAME`. Senza secret o senza keystore Android il job emette solo un notice e non fa fallire la release (l'AAB resta asset della release GitHub).
- **Firma GPG del repo Flatpak OSTree in CI**: con i secret `FLATPAK_GPG_PRIVATE_KEY` e `FLATPAK_GPG_PASSPHRASE` il workflow firma commit e summary (`flatpak build-update-repo --gpg-sign`) e pubblica la chiave pubblica come `5emanager.gpg` dentro il repo su GitHub Pages: i client usano `flatpak remote-add --gpg-import=...` senza disabilitare la verifica GPG (requisito anche per Flathub).
- **GH_TOKEN come token di pubblicazione**: la pubblicazione del repo Flatpak su gh-pages usa il secret `GH_TOKEN` (PAT) se presente, con fallback automatico su `GITHUB_TOKEN`.
- **Workflow Ops** (`.github/workflows/ops.yml`, solo `workflow_dispatch`): azioni `rerun-failed` (riesegue i job falliti dell'ultima run fallita di un workflow) e `merge-pr` (merge squash + delete branch), eseguite con `gh` e il secret `GH_TOKEN` — il token non lascia mai lo secret store di GitHub.

### Sicurezza
- Nessuna chiave o credenziale è nel repository: i workflow referenziano solo `${{ secrets.* }}` (verificato con scan del tree); le chiavi vanno inserite solo in Settings → Secrets → Actions del repo.

### Corretto
- **Tema condiviso su server Docker**: le impostazioni UI erano in una chiave localStorage per browser, quindi il tema di un utente cambiava a tutti gli account usati nello stesso browser. Ora sulla webapp servita dal server con login sono salvate per account (`dnd5e.ui.v1::<username>`, con migrazione una-tantum dalla chiave base) — `setUISettingsAccount` agganciato a login/logout/`/api/me`; test in `apps/web/test/uiSettings.test.ts`.
- **Login/admin/setup/invite senza tema**: nuove pagine statiche leggono ora le stesse impostazioni dell'app tramite `theme.js` (servito come path pubblico `/theme.js`), con palette sincronizzate da test (`packages/server/test/theme-sync.test.ts`).
- **Icone "candy" disallineate**: la tile colorata ora è una classe CSS (`.candy-icon`) con gradiente del tema (accent→accent2) e glifo centrato, niente più stili inline fuori asse.

### Cambiato
- **Icone**: 20 nuove icone (shield, skull, clock, star, warn, sparkles, cloud, mail, send, download, coins, hand, pin, heart, scroll, camera, gear, volume, mute) e conversione delle emoji principali dell'interfaccia (titoli card, bottoni, badge) in icone coerenti con il set scelto.
- **Flatpak = app desktop nativa** (come l'AppImage): il manifest compila ora il binario Tauri (`cargo build --release` con estensione `rust-stable`, dev WebKitGTK via apt dello SDK) invece di avviare server+browser; `finish-args` con Wayland/X11, rete (P2P/server remoto), notifiche e portal; dati in `~/.var/app/io.github.Tecmat.Manager5e`; `flatpak/emanager.sh` rimosso.

## [0.2.9] — 2026-11-29

### Aggiunto
- **Fix CI**: config NSIS Tauri corretta, flatpak-builder in modalità `--user`, app-id Flatpak valido `io.github.Tecmat.Manager5e` e source `path: ..` (root del repo); runtime Node 22 (estensione SDK node22) e rete abilitata in build (`--share=network` per npm ci); branch OSTree `stable` per remote-add/update standard.
- **Docker: update senza `git pull`** — il tag dell'immagine è ora `${DND5E_SERVER_TAG:-latest}` nei compose (`docker/.env.example` documenta la variabile): `docker compose pull && docker compose up -d` scarica la nuova release da GHCR senza toccare il clone.
- **Flatpak** — `flatpak/` con manifest, launcher, desktop/metainfo/icone; workflow `.github/workflows/flatpak.yml` che a ogni release pubblica `5emanager-<versione>.flatpak` (single-file) e il repo OSTree; guida in `docs/FLATPAK.md` (build locale, repo proprio, sottomissione Flathub).
- **Installer Windows (NSIS)** — `bundle.windows.nsis` in `src-tauri/tauri.conf.json` (installazione per utente, IT/EN); la release ora include `5e.Manager_<versione>_x64-setup.exe` oltre allo zip portatile.

## [0.2.0] — 2026-11-28

### Aggiunto
- **Versionamento delle schede**: snapshot persistenti per scheda (auto max 1/ora, manuale con etichetta, automatico prima del level-up) con ripristino ed eliminazione — `apps/web/src/versions.ts`, card in Panoramica.
- **Storico dei tiri del combattimento** (`rollHistory`, cap 200): attacchi, danni e initiative registradosi con round, attore e bersaglio; card 🎲 Tiri in locale e online (`CombatLog.tsx`).
- **Editor incantesimi custom**: campo upcast (`higherLevel`) con anteprima dei dadi extra per slot.
- **Accessibilità**: focus visibile, `aria-current` sulle tab attive, aria-label sui bottoni solo-icona, rispetto di `prefers-reduced-motion`.
- **Dado animato** con totale che "rotola" durante il tiro e suono opzionale (toggle 🔊/🔇 persistente, WebAudio senza asset).
- **Test e2e multiplayer**: server di gioco in CI + host via app e player via WebSocket (XP del master verificato end-to-end).
- **Audit automatico dei dati SRD** in CI: validazione di tutte le definizioni, 12 classi PHB, ≥3 archetipi per classe, incantesimi/razze/nemici/background.
- **CHANGELOG.md** pubblico e dialog **"Novità"** in-app al cambio di versione.

### Corretto
- Validazione upcast troppo restrittiva (testi descrittivi senza `+NdM`) e arma con danno `-` (es. rete).

## [0.1.97]

### Aggiunto
- **Pronto per il Play Store**: AAB release-signed nelle release GitHub; self-update in-app rimosso per AAB/APK (gli aggiornamenti passano da Play) e rimossa la permission `REQUEST_INSTALL_PACKAGES`.
- **Moderazione lato server**: blocca/segnala giocatore (core + server + P2P) e log di moderazione JSONL attivabile (`DND5E_MODERATION_LOG`); panneau "Moderation log" in `/admin`.
- **Validazione server-side delle immagini PG**: allowlist data-URL (png/jpeg/webp/gif), magic bytes, max 1 MiB e dimensioni ≤ 4096 px.
- **Background come entità SRD** (13 background) con competenze automatiche in creazione.
- Icone e feature graphic per il Play Store (512×512, 1024×500).

### Cambiato
- Pulsante update solo dove serve: desktop sempre, web solo admin loggato, APK solo badge di versione.
- Fix UI sotto la barra di navigazione Android (safe-area), PDF scheda in stile pergamena, export JSON su AppImage via comando Tauri `save_text_file`.
- Documentazione pubblica e neutra (niente istruzioni private di publishing nel repo; runbook in `docs-private/` ignorata da git).

## [0.1.x] — 0.1.52 → 0.1.96 (riepilogo)

- Multiplayer P2P LAN (QR/codice invito, discovery, resume campagne) e server WS con auth, 2FA TOTP, passkey WebAuthn, ruoli admin, pannello `/admin`.
- Campagne online: combattimento con mappa tattica e template, timer di turno, chat, log/statistiche, inventario e tesoreria di gruppo, note di sessione, XP a tutta la party, kick/blocco/segnalazione giocatori, riconnessione automatica.
- Schede: creazione (array standard/point-buy/4d6), level-up con talenti e archetipi, incantesimi con upcast e preferiti, inventario con equipaggiamento/attunement/negozio/crafting, riposo breve/lungo, diario di sessione, undo, export/import libreria e PDF, import da D&D Beyond, pregen, simulazione al liv 20.
- Piattaforme: PWA offline (service worker), desktop Tauri (Windows/macOS/Linux) con self-update, Android Capacitor con AAB per Play Store.
- Sicurezza: rate limit, audit log, hardening HTTPS (`security.txt`, allowlist admin), moderazione.
- Test: suite vitest (core/server/web) + e2e Playwright in CI; immagini Docker su GHCR.

[0.2.9]: https://github.com/Tecmat/5emanager/releases/tag/v0.2.9
[0.2.7]: https://github.com/Tecmat/5emanager/releases/tag/v0.2.7
[0.2.0]: https://github.com/Tecmat/5emanager/releases/tag/v0.2.0
[0.1.97]: https://github.com/Tecmat/5emanager/releases/tag/v0.1.97
