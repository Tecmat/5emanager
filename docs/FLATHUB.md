# Pubblicazione su Flathub

L'app e' gia' pronta: app-id `io.github.Tecmat.Manager5e` (segmenti che non iniziano con cifra),
metainfo XML in `flatpak/`, repo OSTree pubblicato su
`https://tecmat.github.io/5emanager/flatpak-repo/` (ramo `stable` di gh-pages).

## Prerequisiti

1. **Repo OSTree firmato GPG**: la CI firma commit e summary se il secret
   `FLATPAK_GPG_PRIVATE_KEY` (+ `FLATPAK_GPG_PASSPHRASE`) e' impostato
   (`flatpak build-update-repo --gpg-sign`). Senza firma gli utenti devono disabilitare
   la verifica (`gpg-verify-summary=false`), non accettabile su Flathub.
2. **AppStream metainfo** conforme (gia' presente: `flatpak/io.github.Tecmat.Manager5e.metainfo.xml`).
3. **Screenshot** nel repo Flathub (da aggiungere in `flathub/` al momento della PR).

## Passi (da fare a mano, una volta)

```bash
# 1. fork di flathub/flathub e branch
# 2. copia il manifest: cp flatpak/io.github.Tecmat.Manager5e.yml flathub/
#    (nel manifest Flathub la source punta al repo git, non al bundle prebuilt:
#     si compila tutto in sandbox — vedi nota sotto)
# 3. PR su flathub/flathub
```

Nota: il nostro manifest usa il binario Tauri prebuilt (come l'AppImage). Per Flathub
occorre una variante che compila da sorgente nella sandbox Flatpak (runtime + node +
cargo + webkit2gtk). La base resta la stessa: `flatpak/io.github.Tecmat.Manager5e.yml`.
