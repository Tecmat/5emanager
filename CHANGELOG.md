# Changelog

Tutte le versioni notevoli di 5e Manager. Il formato segue [Keep a Changelog](https://keepachangelog.com/it/1.1.0/); le novità vengono mostrate anche in-app al cambio di versione (`apps/web/src/news.ts`).

## [Unreleased]

### Aggiunto
- **Upload automatico dell'AAB su Play a ogni release**: job `play-upload` in `.github/workflows/release.yml` + `scripts/play-upload.mjs` (Play Developer API v3 hand-rolled: JWT RS256 via `node:crypto`, nessuna dipendenza nuova). Usa il secret `PLAY_SERVICE_ACCOUNT_JSON`; traccia di default `closed` (test chiusi, overridabile con la repository variable `PLAY_TRACK`), package overridabile con `PLAY_PACKAGE_NAME`. Senza secret o senza keystore Android il job emette solo un notice e non fa fallire la release (l'AAB resta asset della release GitHub).
- **Firma GPG del repo Flatpak OSTree in CI**: con i secret `FLATPAK_GPG_PRIVATE_KEY` e `FLATPAK_GPG_PASSPHRASE` il workflow firma commit e summary (`flatpak build-update-repo --gpg-sign`) e pubblica la chiave pubblica come `5emanager.gpg` dentro il repo su GitHub Pages: i client usano `flatpak remote-add --gpg-import=...` senza disabilitare la verifica GPG (requisito anche per Flathub).
- **GH_TOKEN come token di pubblicazione**: la pubblicazione del repo Flatpak su gh-pages usa il secret `GH_TOKEN` (PAT) se presente, con fallback automatico su `GITHUB_TOKEN`.
- **Workflow Ops** (`.github/workflows/ops.yml`, solo `workflow_dispatch`): azioni `rerun-failed` (riesegue i job falliti dell'ultima run fallita di un workflow) e `merge-pr` (merge squash + delete branch), eseguite con `gh` e il secret `GH_TOKEN` — il token non lascia mai lo secret store di GitHub.

### Sicurezza
- Nessuna chiave o credenziale è nel repository: i workflow referenziano solo `${{ secrets.* }}` (verificato con scan del tree); le chiavi vanno inserite solo in Settings → Secrets → Actions del repo.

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
