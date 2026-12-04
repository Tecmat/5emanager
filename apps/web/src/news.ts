/**
 * Novità mostrate in-app al cambio di versione (dialog "Novità della vX.Y.Z").
 * La chiave `dnd5e.newsSeen.v1` in localStorage registra l'ultima versione vista.
 * Le voci rispecchiano CHANGELOG.md (repo root).
 */

export interface NewsEntry {
  version: string;
  /** data di rilascio (opzionale, mostrata nella pagina news) */
  date?: string;
  it: string[];
  en: string[];
}

export const NEWS_SEEN_KEY = 'dnd5e.newsSeen.v1';

export const NEWS: NewsEntry[] = [
  {
    version: '0.2.17',
    it: [
      'Rework grafico sperimentale: 3 nuove palette complete (Mezzanotte, Brace, Smeraldo), card "placca incisa" con angoli ad accento, bottoni con bordo spesso che si comprimono al click, medaglioni per le caratteristiche, plaquette per il dado, sigillo d20 nella Home e modali con alone colorato \u2014 tutto su variabili di tema.',
    ],
    en: [
      'Experimental graphic rework: 3 new full palettes (Midnight, Ember, Verdant), "engraved plaque" cards with accent corner brackets, chunky buttons that press down on click, ability-score medallions, dice plaque, rotating d20 sigil on the Home page and accent-glow modals \u2014 all via theme variables.',
    ],
  },
  {
    version: '0.2.16',
    it: [
      'Rework UI completo: card che si sollevano in hover, bottoni con glow e stati focus per tastiera, tab a pill con gradiente, input con anello ad accento, modali con bordo colorato — tutto su variabili di tema, quindi valido anche per light e palette daltonismo.',
      'Fix: icone "candy" nei titoli delle card di nuovo perfettamente centrate (il margine veniva applicato anche al glifo interno).',
    ],
    en: [
      'Full UI rework: cards lift on hover, buttons with glow and keyboard focus rings, pill tabs with gradient, accent focus ring on inputs, accent-bordered modals — all via theme variables, so it works with light and colorblind palettes too.',
      'Fix: "candy" icons in card titles perfectly centered again (the margin was also applied to the inner glyph).',
    ],
  },
  {
    version: '0.2.15',
    it: [
      'Backlog 200 completato: 100 feature in 10 lotti — resistenze e sensi in scheda, multiattacco e copertura in combattimento, aura e griglia hex sulla mappa, votazioni e menzioni in chat, backup crittografato, palette per daltonismo e altre house-rules.',
      'Fix Flatpak: la versione mostrata in GNOME Software ora è corretta (timbrata in automatico a ogni release).',
    ],
    en: [
      'Backlog 200 completed: 100 features in 10 batches — resistances and senses in the sheet, multiattack and cover in combat, auras and hex grid on the map, votes and mentions in chat, encrypted backup, colorblind palettes and more house-rules.',
      'Fix Flatpak: the version shown in GNOME Software is now correct (auto-stamped on every release).',
    ],
  },
  {
    version: '0.2.14',
    it: [
      'Fix Android (APK): la barra di sistema non copre più i pulsanti in fondo, anche a fondo scroll (safe-area bottom robusta).',
      'Fix: icone "candy" sempre centrate nella tile colorata su ogni dispositivo.',
      'Fix Flatpak: la finestra ora appare all\'avvio (renderer WebKitGTK fixato in sandbox).',
    ],
    en: [
      'Fix Android (APK): the system navigation bar no longer covers the bottom buttons, even when scrolled to the end (robust safe-area bottom).',
      'Fix: "candy" icons always centered in the colored tile on every device.',
      'Fix Flatpak: the window now appears on launch (WebKitGTK renderer fixed in sandbox).',
    ],
  },
  {
    version: '0.2.13',
    it: [
      'Fix Android: footer e overlay fissi (toast, tour) non finiscono più sotto la barra di navigazione di sistema (safe-area bottom/top).',
      'Fix: icone "candy" sempre centrate nella tile colorata (auto-centramento del glifo misurato sul glifo reale).',
      'Flatpak: repo OSTree firmato GPG in CI (secret FLATPAK_GPG_PRIVATE_KEY rinominato correttamente) — installabile senza disabilitare la verifica.',
    ],
    en: [
      'Fix Android: footer and fixed overlays (toasts, tour) no longer sit under the system navigation bar (safe-area bottom/top).',
      'Fix: "candy" icons always centered in the colored tile (glyph auto-centering measured on the real glyph).',
      'Flatpak: OSTree repo GPG-signed in CI (FLATPAK_GPG_PRIVATE_KEY secret renamed correctly) — installable without disabling verification.',
    ],
  },
  {
    version: '0.2.12',
    it: [
      'Backlog "100 feature in 10 lotti" completato: lotto 6 (chat Markdown, reazioni, sussurri, AFK, pausa campagna, promuovi master), lotto 7 (editor background, .5epack versionati, duplica incantesimo, icone, preset mappa), lotto 8 (export .5esheet, snapshot giornaliera + diff versioni, sync 2 tab, campagne su account, import D&D Beyond/FightClub/CritterDB, backup auto .5ebackup, ricerca globale Ctrl+K), lotto 9 (alto contrasto AAA, testo A−/A+, layout compatto, mappa da tastiera, aria-live dado, tour guidato, tooltip meccaniche), lotto 10 (promemoria server con push, zsync AppImage, docker multi-arch, badge versione + pagina novità storica).',
      'Android: build ottimizzata con AGP 9 + R8 full mode (pre-launch report "Ottimizzazione del codice DEX" risolta), validata in CI a ogni push.',
    ],
    en: [
      '"100 features in 10 batches" backlog completed: batch 6 (Markdown chat, reactions, whispers, AFK, campaign pause, promote master), batch 7 (background editor, versioned .5epack, duplicate spell, icons, map presets), batch 8 (.5esheet export, daily snapshots + version diff, 2-tab sync, campaigns on account, D&D Beyond/FightClub/CritterDB import, auto .5ebackup, global Ctrl+K search), batch 9 (AAA high contrast, A−/A+ text size, compact layout, keyboard map navigation, dice aria-live, guided tour, mechanics tooltips), batch 10 (server reminders with push, AppImage zsync, multi-arch docker, version badge + full news page).',
      'Android: AGP 9 + R8 full mode optimized build (Play pre-launch "DEX code optimization" fixed), CI-validated on every push.',
    ],
  },
  {
    version: '0.2.11',
    it: [
      'Mappa tattica: righello di misura (celle e piedi con un clic), fog of war per il master (copri/scopri aree, pulisci) e luce dei token con cerchi sulla mappa; il pan parte ora solo zoomati e dopo 6 px di trascinamento, i token non spostano più la mappa.',
      'Campagna: diario tipizzato con filtri, promemoria del master per giocatore con notifica alla scadenza, log eventi con timestamp, pin dei messaggi in chat ed export di diario/chat in Markdown.',
      'Scheda: macro dadi nominate (clic = tira), esporta in Markdown/JSON, "Duplica scheda", scala interfaccia 85–125%, barra PF colorata e filtro dei tiri nel log di combattimento.',
      'Fix: "Clona" delle schede pregen ora crea e apre davvero la scheda.',
    ],
    en: [
      'Tactical map: measure ruler (cells and feet on click), master fog of war (cover/reveal areas, clear) and token lights with circles on the map; panning now only when zoomed and after 6 px of drag, tokens no longer move the map.',
      'Campaign: typed journal with filters, master per-player reminders with expiry notification, timestamped event log, chat message pinning and Markdown export of journal/chat.',
      'Sheet: named dice macros (click = roll), Markdown/JSON export, "Duplicate sheet", 85–125% UI scale, colored HP bar and roll filter in the combat log.',
      'Fix: "Clone" on pregen sheets now really creates and opens the sheet.',
    ],
  },
  {
    version: '0.2.10',
    it: [
      'Flatpak ora è l\'app desktop nativa (come l\'AppImage): finestra propria, niente browser — multiplayer P2P LAN integrato o server remoto configurabile in Campagna.',
      'Tema e palette sono ora per-account sulla webapp del server (Docker): il tuo tema non cambia più agli altri utenti dello stesso browser; login e admin seguono il tema dell\'app.',
      'Icone ridisegnate: tile colorate con il gradiente del tema e allineate al centro, 20 nuove icone e le emoji dell\'interfaccia convertite in icone.',
      'CI: a ogni release l\'AAB viene caricato automaticamente su Play (traccia test chiusi) e il repo Flatpak viene firmato GPG e pubblicato su GitHub Pages; nuovo workflow Ops per rieseguire job falliti e merge di PR.',
    ],
    en: [
      'Flatpak is now a native desktop app (like the AppImage): its own window, no browser — built-in LAN P2P multiplayer or a remote server configurable in Campaign.',
      'Theme and palette are now per-account on the server webapp (Docker): your theme no longer changes for other users of the same browser; login and admin follow the app theme.',
      'Icons reworked: colored tiles use the theme gradient and are centered, 20 new icons, and UI emojis converted to icons.',
      'CI: on every release the AAB is uploaded automatically to Play (closed testing track) and the Flatpak repo is GPG-signed and published to GitHub Pages; new Ops workflow to rerun failed jobs and merge PRs.',
    ],
  },
  {
    version: '0.2.9',
    it: [
      'Distribuzione: build Flatpak (file singolo + repo OSTree nella release) e installer Windows NSIS (`*-setup.exe`) nella stessa release GitHub.',
      'Docker: gli aggiornamenti ora si fanno con `docker compose pull && docker compose up -d` senza `git pull` (tag `latest` di default, fissabile con `DND5E_SERVER_TAG`).',
    ],
    en: [
      'Distribution: Flatpak build (single-file + OSTree repo in the release) and Windows NSIS installer (`*-setup.exe`) in the same GitHub release.',
      'Docker: updates now via `docker compose pull && docker compose up -d` without `git pull` (default `latest` tag, pinnable with `DND5E_SERVER_TAG`).',
    ],
  },
  {
    version: '0.2.0',
    it: [
      'Versionamento delle schede: snapshot automatici (max 1/ora), "Salva versione" manuale e snapshot prima del level-up, con ripristino ed eliminazione.',
      'Storico dei tiri del combattimento (attacchi, danni, initiative) con card dedicata, in locale e online.',
      'Editor incantesimi custom con campo upcast e anteprima dei dadi extra per slot.',
      'Accessibilità: focus visibile, aria-current sulle tab, aria-label sui bottoni solo-icona, rispetto di prefers-reduced-motion.',
      'Dado animato con suono opzionale (toggle persistente).',
      'Test e2e multiplayer: host via app e giocatore via server, XP dal master verificato in CI.',
      'Audit automatico dei dati SRD (12 classi, archetipi, incantesimi) in CI.',
    ],
    en: [
      'Sheet versioning: automatic snapshots (max 1/hour), manual "Save version" and pre-level-up snapshot, with restore and delete.',
      'Combat roll history (attacks, damage, initiative) with a dedicated card, local and online.',
      'Custom spell editor with upcast field and extra-dice preview per slot.',
      'Accessibility: visible focus, aria-current on tabs, aria-label on icon-only buttons, prefers-reduced-motion respected.',
      'Animated dice roll with optional sound (persistent toggle).',
      'Multiplayer e2e test: host via app and player via server, master XP verified in CI.',
      'Automatic SRD data audit (12 classes, archetypes, spells) in CI.',
    ],
  },
  {
    version: '0.1.97',
    it: [
      'Pronto per il Play Store: AAB release-signed nelle release, niente self-update in-app su APK/AAB (aggiornamenti via Play), nessuna richiesta di REQUEST_INSTALL_PACKAGES.',
      'Moderazione lato server: blocca/segnala giocatore + log di moderazione attivabile; immagini PG validate server-side (tipo, magic bytes, dimensioni, 1 MiB max).',
      'Background come entità SRD con competenze automatiche.',
      'Pulsante update solo dove serve: desktop sempre, web solo admin loggato, APK solo indicatore di versione. Safe-area Android, PDF scheda stile pergamena, export JSON su AppImage.',
    ],
    en: [
      'Play Store ready: release-signed AAB in releases, no in-app self-update on APK/AAB (updates via Play), no REQUEST_INSTALL_PACKAGES.',
      'Server-side moderation: block/report player + toggleable moderation log; server-side character image validation (type, magic bytes, dimensions, 1 MiB max).',
      'Backgrounds as SRD entities with automatic skill proficiencies.',
      'Update button only where needed: desktop always, web only for logged-in admin, APK version badge only. Android safe-area, parchment-style PDF sheet, JSON export on AppImage.',
    ],
  },
];

export function newsFor(version: string): NewsEntry | undefined {
  return NEWS.find((n) => n.version === version);
}
