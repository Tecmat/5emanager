# Pubblicazione su winget / Chocolatey

1. Compila `Tecmat.Manager5e.installer.yaml` con l'hash SHA256 reale del `*-setup.exe`
   della release (`(Get-FileHash ... -Algorithm SHA256).Hash` su Windows).
2. `winget validate --manifest packaging/winget` poi PR su `microsoft/winget-pkgs`
   (percorso `manifests/t/Tecmat/Manager5e/<versione>/`).
3. Chocolatey: stesso installer, `choco pack` con un nuspec che scarica lo stesso
   `*-setup.exe` (command line silent supportata dall'NSIS: `/S`).
