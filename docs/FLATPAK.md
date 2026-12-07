# Flatpak — 5e Manager

La build Flatpak produce un pacchetto che puoi installare in locale, distribuire come file singolo
(`.flatpak`) o pubblicare come **repo OSTree** (da aggiungere con `flatpak remote-add`), fino alla
sottomissione su [Flathub](https://flathub.org).

Il pacchetto è l'**app desktop nativa** (Tauri/WebKitGTK), come l'AppImage: si apre in una
finestra propria, senza browser e senza server da avviare a mano. Il multiplayer usa il **P2P
sulla rete locale** (integrato nell'app: host e giocatori si trovano da soli) oppure un
**server remoto** configurabile nell'app (tab Campagna). I dati persistono in
`~/.var/app/io.github.Tecmat.Manager5e`.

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

Nessuna variabile da impostare: l'app si avvia con un click dall'icona. Per il multiplayer
online con un tuo server (es. Docker su un NAS), basta inserire l'URL del server in
**Campagna → Server remoto** dentro l'app.

## Build locale

```bash
sudo apt-get install flatpak flatpak-builder
sudo apt-get install libwebkit2gtk-4.1-dev libgtk-3-dev libayatana-appindicator3-dev librsvg2-dev
flatpak remote-add --if-not-exists flathub https://dl.flathub.org/repo/flathub.flatpakrepo
flatpak install -y flathub org.freedesktop.Platform//24.08 org.freedesktop.Sdk//24.08
# 1) compila il binario Tauri sul sistema (come fa la CI nel workflow flatpak.yml)
npm ci && npm run build -w @dnd5e/web
(cd src-tauri && cargo build --release)
mkdir -p flatpak/bin && cp src-tauri/target/release/emanager flatpak/bin/
# 2) impacchetta: il manifest prende il binario precompilato da flatpak/bin/emanager
#    (niente apt/cargo dentro la sandbox di flatpak-builder, niente rete richiesta)
flatpak-builder --user --install --force-clean build-dir flatpak/io.github.Tecmat.Manager5e.yml
flatpak run io.github.Tecmat.Manager5e
sudo apt-get install flatpak flatpak-builder
flatpak remote-add --if-not-exists flathub https://dl.flathub.org/repo/flathub.flatpakrepo
flatpak install -y flathub \
  org.freedesktop.Platform//24.08 org.freedesktop.Sdk//24.08 \
  org.freedesktop.Sdk.Extension.node22//24.08 org.freedesktop.Sdk.Extension.rust-stable//24.08
# la build scarica da rete (apt + npm ci + cargo): serve --share=network (già nel manifest)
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

Note: Flathub builda offline da sorgenti, ma una build Tauri ha bisogno di rete (cargo/npm):
per Flathub la via pratica e' allegare il **binario precompilato** (come fa questo repo:
la CI compila su ubuntu e il manifest lo reimpacchetta), oppure sorgenti vendored
(`flatpak-cargo-generator` + `flatpak-node-generator`). Il repo OSTree della CI e' gia'
firmato GPG (commit + summary, vedi sopra), come richiesto dalle linee guida. Vedi le
[linee guida Flathub](https://docs.flathub.org/docs/for-app-authors/submission).

## Troubleshooting

- **L'app si avvia ma non appare nessuna finestra**: è il renderer DMA-BUF di WebKitGTK
  (2.42+) che fallisce dentro la sandbox flatpak. Il manifest lo disabilita già con
  `--env=WEBKIT_DISABLE_DMABUF_RENDERER=1` + `--env=WEBKIT_DISABLE_COMPOSITING_MODE=1`
  (su alcuni driver il primo da solo non basta) + `--env=WEBKIT_FORCE_SANDBOX=0`
  (la sandbox bubblewrap di WebKitGTK fallisce annidata dentro flatpak) e concede la GPU
  con `--device=dri`. Se usi una build vecchia, avvia a mano con:
  `flatpak run --env=WEBKIT_DISABLE_DMABUF_RENDERER=1 --env=WEBKIT_DISABLE_COMPOSITING_MODE=1 --env=WEBKIT_FORCE_SANDBOX=0 --device=dri io.github.Tecmat.Manager5e`
- **L'app non parte proprio / crasha all'avvio**: raccogli i log con
  `flatpak run io.github.Tecmat.Manager5e` (da terminale) e verifica la versione installata
  con `flatpak info io.github.Tecmat.Manager5e` — se è vecchia, aggiorna con
  `flatpak update io.github.Tecmat.Manager5e`.

## Struttura

- `flatpak/io.github.Tecmat.Manager5e.yml` — manifest: installa il binario Tauri precompilato
  (`flatpak/bin/emanager`, prodotto dal job CI sul runner) + desktop + metainfo + icone
- `flatpak/*.desktop`, `flatpak/*.metainfo.xml` — desktop e metadati
- `.flatpakignore` — esclude node_modules/dist/target/etc. dal sorgente del build
- runtime: `org.freedesktop.Platform//24.08` (include gia' WebKitGTK 4.1, GTK3, libsoup3,
  ayatana-appindicator); `finish-args` danno rete (P2P/server), Wayland/X11, notifiche e portal
