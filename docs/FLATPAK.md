# Flatpak — 5e Manager

La build Flatpak produce un pacchetto che puoi installare in locale, distribuire come file singolo
(`.flatpak`) o pubblicare come **repo OSTree** (da aggiungere con `flatpak remote-add`), fino alla
sottomissione su [Flathub](https://flathub.org).

Il pacchetto avvia il **server locale** (web app + WebSocket multiplayer) su `127.0.0.1:3001`
e apre la pagina nel browser di sistema. I dati persistono in `~/.local/share/5emanager`.

## Cosa produce la CI

A ogni tag `v*` (e manualmente da Actions → Flatpak → Run workflow) il workflow
`.github/workflows/flatpak.yml` compila con `flatpak-builder` e pubblica sulla release:

- `5emanager-<versione>.flatpak` — bundle single-file
- `5emanager-repo-<versione>.tar.gz` — repo OSTree (per `flatpak remote-add`)

Il repo OSTree pubblicato su GitHub Pages (cartella `flatpak-repo/`) viene **firmato GPG**
(commit + summary) quando la CI ha i secret configurati, e in quel caso pubblica anche la
chiave pubblica come `flatpak-repo/5emanager.gpg`.

## Installazione

```bash
# 1) file singolo (più semplice)
flatpak install ./5emanager-0.2.0.flatpak
flatpak run io.github.Tecmat.Manager5e

# 2) da un repo OSTree remoto -> aggiornamenti automatici con `flatpak update`
#    La CI pubblica il repo OSTree sul branch gh-pages (cartella flatpak-repo/),
#    servito da GitHub Pages (Settings -> Pages -> branch gh-pages).
#    Repo firmato GPG (default quando la CI ha la chiave configurata): scarica la
#    chiave pubblica publicada accanto al repo e passala a --gpg-import, cosi'
#    commit e summary vengono verificati e non serve disabilitare nulla:
curl -fLO https://tecmat.github.io/5emanager/flatpak-repo/5emanager.gpg
flatpak remote-add --if-not-exists --user --gpg-import=5emanager.gpg 5emanager https://tecmat.github.io/5emanager/flatpak-repo/
#    (se avevi gia' aggiunto il remote senza chiave: flatpak remote-modify --gpg-import=5emanager.gpg 5emanager)
flatpak remote-ls 5emanager
flatpak install --user 5emanager io.github.Tecmat.Manager5e   # branch 'stable' di default
#    e a ogni nuova release basta:
flatpak update
#
#    Repo non firmato (release pubblicate prima della firma GPG): il trasporto e'
#    HTTPS, pero' disattiva la verifica delle firme di commit e summary, altrimenti
#    remote-ls/install falliscono:
#    flatpak remote-add --if-not-exists --user 5emanager https://tecmat.github.io/5emanager/flatpak-repo/
#    ostree --repo="$HOME/.local/share/flatpak/repo" config set --group 'remote "5emanager"' gpg-verify false
#    ostree --repo="$HOME/.local/share/flatpak/repo" config set --group 'remote "5emanager"' gpg-verify-summary false
#
#    Alternativa senza Pages: scarica 5emanager-repo-<versione>.tar.gz dalla release,
#    estrailo su un tuo hosting statico e usa quell'URL nel remote-add.
```

Variabili utili all'avvio: `DND5E_PORT=3002 emanager` (cambia porta), `emanager --no-browser`
(niente apertura automatica del browser).

## Build locale

```bash
sudo apt-get install flatpak flatpak-builder
flatpak remote-add --if-not-exists flathub https://dl.flathub.org/repo/flathub.flatpakrepo
flatpak install -y flathub org.freedesktop.Platform//24.08 org.freedesktop.Sdk//24.08 org.freedesktop.Sdk.Extension.node22//24.08
flatpak-builder --user --install --force-clean build-dir flatpak/io.github.Tecmat.Manager5e.yml
flatpak run io.github.Tecmat.Manager5e
```

Il manifest usa `type: dir` (build dalla checkout corrente). Per la sottomissione a Flathub
sostituisci la source con il repo git + tag, es.:

```yaml
sources:
  - type: git
    url: https://github.com/Tecmat/5emanager
    tag: v0.2.0
```

## Pubblicazione su Flathub

1. Fork di `flathub/flathub` (o `flathub/<app-id>` per app nuove: crea il repo con il manifest).
2. Copia `flatpak/io.github.Tecmat.Manager5e.yml` (con source git+tag) e metainfo/icone nel repo.
3. Apri una PR: la buildbot di Flathub compila e testa il pacchetto.
4. A merge, l'app è su Flathub: `flatpak install flathub io.github.Tecmat.Manager5e`.

Note: Flathub richiede che le dipendenze di build siano sorgenti (per Node ci sono
`flatpak-node-generator` / `npm-sources.json`); la build via `npm ci` in CI va bene per il repo
proprio, per Flathub valuta il generator. Il repo OSTree della CI e' gia' firmato GPG
(commit + summary, vedi sopra), come richiesto dalle linee guida. Vedi le
[linee guida Flathub](https://docs.flathub.org/docs/for-app-authors/submission).

## Struttura

- `flatpak/io.github.Tecmat.Manager5e.yml` — manifest
- `flatpak/emanager.sh` — launcher (server su 127.0.0.1 + apertura browser)
- `flatpak/*.desktop`, `flatpak/*.metainfo.xml` — desktop e metadati
- `.flatpakignore` — esclude node_modules/dist/etc. dal sorgente del build
- il server viene impacchettato con esbuild in un unico `.mjs` in `/app/lib/5emanager/server/src/`
  (il nome conserva il marker `server/src/index` che fa partire il main)
