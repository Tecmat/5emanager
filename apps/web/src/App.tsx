import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { rollDice, totalLevel } from '@dnd5e/core';
import { useStore, isCampaignSheetId , CUSTOM_KEY } from './store.js';
import { useNet, sha256Hex } from './netStore.js';
import { hasPendingDeepLink, onDeepLink, queueDeepLink } from './deepLink.js';
import CreateForm from './CreateForm.js';
import Onboarding, { ONBOARD_KEY } from './Onboarding.js';
import SetupPage, { isSetupDone, SETUP_KEY, shouldShowClientSetup } from './SetupPage.js';
import CommandPalette, { type Command } from './CommandPalette.js';
import Tour, { TOUR_KEY } from './Tour.js';
import NewsPage from './NewsPage.js';
import webPkg from '../package.json';
import { maybeAutoBackup } from './backup.js';
import { loadJSON } from './storage.js';
import UpdateButton from './UpdateButton.js';
import Icon from './icons.js';
import { MAIN_PAGES, SHEET_TABS, type Page, type SheetTabId } from './tabs.js';
import { orderTabs, resolvedTheme, updateUISettings, useUISettings } from './uiSettings.js';
import { dueReminder, fireNotification, markNotified, type Reminder } from './reminder.js';
import { requestResume } from './p2pSaved.js';
import { getCurrentVersion } from './update.js';
import { NEWS_SEEN_KEY, newsFor, type NewsEntry } from './news.js';

// code-splitting: ogni tab è un chunk separato (P2 performance)
const HomeTab = lazy(() => import('./HomeTab.js'));
const P2PCampaignsTab = lazy(() => import('./P2PCampaignsTab.js'));
const Overview = lazy(() => import('./Overview.js'));
const SpellsTab = lazy(() => import('./SpellsTab.js'));
const InventoryTab = lazy(() => import('./InventoryTab.js'));
const CustomTab = lazy(() => import('./CustomTab.js'));
const CombatTab = lazy(() => import('./CombatTab.js'));
const CampaignTab = lazy(() => import('./CampaignTab.js'));
const AccountTab = lazy(() => import('./AccountTab.js'));


const LOCK_KEY = 'dnd5e.lock.v1';

interface LockRec {
  enabled: boolean;
  hash: string;
}

function loadLock(): LockRec {
  try {
    const r = JSON.parse(localStorage.getItem(LOCK_KEY) ?? '{}') as Partial<LockRec>;
    return { enabled: !!r.enabled, hash: r.hash ?? '' };
  } catch {
    return { enabled: false, hash: '' };
  }
}

export default function App() {
  const { char, sheets, ready, selectSheet, reg, lang, setLang, t, tf, viewChar, viewLabel, setViewChar, undo, canUndo, campaignMeta } = useStore();
  const { conn, lastPush } = useNet();
  const [pushSeen, setPushSeen] = useState(0);
  // page null = auto: pagina scheda se c'è una scheda attiva, altrimenti home
  const [page, setPage] = useState<Page | null>(null);
  const [sheetTab, setSheetTab] = useState<SheetTabId>('panoramica');
  const ui = useUISettings();
  const effTheme = resolvedTheme(ui);
  // tab effettivamente mostrate (ordine/visibilità personalizzabili dalla Home)
  const visibleMain = useMemo(() => { const v = orderTabs(MAIN_PAGES, ui.mainTabOrder, ui.mainTabHidden); return v.length ? v : [MAIN_PAGES[0]]; }, [ui.mainTabOrder, ui.mainTabHidden]);
  const visibleSheet = useMemo(() => { const v = orderTabs(SHEET_TABS, ui.sheetTabOrder, ui.sheetTabHidden); return v.length ? v : [SHEET_TABS[0]]; }, [ui.sheetTabOrder, ui.sheetTabHidden]);
  const [online, setOnline] = useState(() => navigator.onLine);
  const [reminderBanner, setReminderBanner] = useState<Reminder | null>(null);
  const [creating, setCreating] = useState(false);
  /** risultato del tira-dado rapido dalla palette (toast) */
  const [rollToast, setRollToast] = useState<string | null>(null);
  const rollToastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const quickRoll = (dice: string) => {
    const r = rollDice(dice, 'none');
    setRollToast(r ? `${dice} → ${r.total}${r.rolls.length ? ` [${r.rolls.join(', ')}]` : ''}` : `${dice} → ?`);
    if (rollToastTimer.current) clearTimeout(rollToastTimer.current);
    rollToastTimer.current = setTimeout(() => setRollToast(null), 4500);
  };
  /** tour guidato al primo avvio */
  const [tourStep, setTourStep] = useState<number | null>(null);
  /** pagina news completa (storico) */
  const [newsAllOpen, setNewsAllOpen] = useState(false);
  useEffect(() => {
    if (!ready) return;
    // niente tour nei test automatici (navigator.webdriver): bloccherebbe i click degli e2e
    if (navigator.webdriver) return;
    try { if (!localStorage.getItem(TOUR_KEY)) setTourStep(0); } catch { /* ignore */ }
  }, [ready]);
  const [editing, setEditing] = useState(false);
  const [lock, setLock] = useState<LockRec>(loadLock);
  const [unlocked, setUnlocked] = useState(() => !loadLock().enabled);
  const [lockPw, setLockPw] = useState('');
  const [lockErr, setLockErr] = useState('');
  const [onboarded, setOnboarded] = useState(() => {
    try { return localStorage.getItem(ONBOARD_KEY) === '1'; } catch { return true; }
  });
  const [setupDone, setSetupDone] = useState(() => isSetupDone());
  const [paletteOpen, setPaletteOpen] = useState(false);

  const createdRef = useRef(false);
  // deep link (QR scansionato con la fotocamera di sistema): vai subito alla pagina Campagna
  useEffect(() => {
    if (hasPendingDeepLink()) setPage('campagna');
    return onDeepLink((raw) => {
      queueDeepLink(raw); // CampaignTab lo consuma e instrada
      setPage('campagna');
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (creating) createdRef.current = true;
    else if (char && createdRef.current) {
      // dopo la creazione di una scheda si apre direttamente la sua pagina
      createdRef.current = false;
      setPage('scheda');
    }
  }, [creating, char]);

  useEffect(() => {
    if (char) setCreating(false);
  }, [char]);

  // in modalità vista (master che guarda un giocatore) si apre la panoramica;esco dalla campagna -> torno alla mia scheda
  useEffect(() => {
    if (viewChar) {
      setPage('scheda');
      setSheetTab('panoramica');
    }
  }, [viewChar]);

  // pagina effettiva: senza scheda attiva la pagina scheda non esiste -> home
  const effPage: Page = page === 'scheda' && !char ? 'home' : page ?? (char ? 'scheda' : 'home');

  // scorciatoie da tastiera: 1-4 pagine/tab, "e" edit on/off, Ctrl/Cmd+Z annulla, Ctrl/Cmd+K palette comandi
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      const typing = !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT');
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        if (!typing || true) { e.preventDefault(); undo(); }
        return;
      }
      if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
      if (/^[1-9]$/.test(e.key)) {
        const n = Number(e.key);
        if (effPage === 'scheda') {
          if (n <= visibleSheet.length) setSheetTab(visibleSheet[n - 1].id);
        } else if (n <= visibleMain.length) {
          setPage(visibleMain[n - 1].id);
        }
      } else if (e.key.toLowerCase() === 'e' && char && !viewChar) setEditing((v) => !v);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [char, viewChar, undo, effPage, visibleMain, visibleSheet]);

  useEffect(() => {
    if (conn.phase !== 'online' && viewChar) setViewChar(null);
  }, [conn.phase, viewChar, setViewChar]);

  // indicatore di rete (PWA offline: senza rete l'app gira dalla cache)
  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => { window.removeEventListener('online', up); window.removeEventListener('offline', down); };
  }, []);

  // promemoria di sessione: notifica quando scade (anche all'avvio se era scaduto)
  useEffect(() => {
    const check = () => {
      const r = dueReminder();
      if (r) {
        markNotified();
        fireNotification(r);
        setReminderBanner(r);
      }
    };
    check();
    const iv = setInterval(check, 20000);
    return () => clearInterval(iv);
  }, []);

  // novità della versione corrente: dialog una volta per versione (news.ts rispecchia CHANGELOG.md)
  const [news, setNews] = useState<NewsEntry | null>(null);
  useEffect(() => {
    let cancelled = false;
    getCurrentVersion()
      .then((v) => {
        if (cancelled || !v || v === '0.0.0') return;
        // niente dialog "novità" nei test automatici (navigator.webdriver) così gli e2e non vengono bloccati
        if (navigator.webdriver) {
          try { localStorage.setItem(NEWS_SEEN_KEY, v); } catch { /* quota */ }
          return;
        }
        let seen = '';
        try { seen = localStorage.getItem(NEWS_SEEN_KEY) ?? ''; } catch { /* ignora */ }
        if (seen === v) return;
        const entry = newsFor(v);
        if (entry) setNews(entry);
        else { try { localStorage.setItem(NEWS_SEEN_KEY, v); } catch { /* quota */ } }
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);
  const dismissNews = () => {
    if (news) { try { localStorage.setItem(NEWS_SEEN_KEY, news.version); } catch { /* quota */ } }
    setNews(null);
  };

  const toggleTheme = () => {
    updateUISettings({ theme: effTheme === 'dark' ? 'light' : 'dark' });
  };

  // backup automatico .5ebackup ogni 7 giorni all'avvio (dopo il caricamento delle schede)
  useEffect(() => {
    if (!ready) return;
    void (async () => {
      try {
        const custom = (await loadJSON(CUSTOM_KEY)) ?? {};
        await maybeAutoBackup(sheets, custom as never);
      } catch { /* best effort */ }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  // comandi della palette (Ctrl/Cmd+K): pagine + ricerca globale su schede, incantesimi, oggetti, diario
  const commands: Command[] = [
    ...visibleMain.map((p, i) => ({ id: 'nav-' + p.id, label: t(p.key, p.fb), hint: `${i + 1}`, run: () => setPage(p.id) })),
    ...sheets.map((sh) => ({
      id: 'sheet-' + sh.id,
      label: `${t('app.openSheet', 'Scheda')}: ${sh.name}`,
      hint: `${sh.classLevels?.map((c) => `liv ${c.level}`).join(' ') ?? ''}`,
      run: () => { selectSheet(sh.id); setPage('scheda'); },
    })),
    ...(char ? [
      ...[...reg.spells.values()].map((sp) => ({
        id: 'sp-' + sp.id,
        label: `${sp.level === 0 ? '✦' : '✨'} ${sp.name}${sp.level ? ` (${sp.level}°)` : ''}`,
        hint: t('tab.incantesimi', 'Incantesimi'),
        run: () => { setPage('scheda'); setSheetTab('incantesimi'); },
      })),
      ...char.inventory.map((it) => ({
        id: 'inv-' + it.id + '-' + it.name,
        label: `🎒 ${it.name}${it.quantity && it.quantity > 1 ? ` ×${it.quantity}` : ''}`,
        hint: t('tab.inventario', 'Inventario'),
        run: () => { setPage('scheda'); setSheetTab('inventario'); },
      })),
      ...[...(char.journal ?? [])].slice(-40).map((j, i) => ({
        id: 'jr-' + i,
        label: `📖 ${j.text.slice(0, 70)}`,
        hint: t('tab.panoramica', 'Panoramica'),
        run: () => { setPage('scheda'); setSheetTab('panoramica'); },
      })),
      ...[...reg.weapons.values()].slice(0, 60).map((w) => ({
        id: 'wp-' + w.id,
        label: `⚔ ${w.name}`,
        hint: t('tab.inventario', 'Inventario'),
        run: () => { setPage('scheda'); setSheetTab('inventario'); },
      })),
    ] : []),
    ...(char ? [{ id: 'nav-scheda', label: `${t('app.openSheet', 'Scheda')}: ${char.name}`, run: () => setPage('scheda') }] : []),
    { id: 'new', label: `${t('app.new', 'Nuovo')} — ${t('cf.title', 'Nuovo personaggio')}`, run: () => setCreating(true) },
    ...['1d20', '2d6', '1d12', '1d10', '1d8', '1d6', '1d4', '1d100'].map((d) => ({
      id: 'roll-' + d,
      label: `${t('app.roll', 'Tira dado')}: ${d}`,
      hint: '🎲',
      run: () => quickRoll(d),
    })),
    { id: 'theme', label: t('app.theme', 'Cambia tema'), run: () => toggleTheme() },
    { id: 'lang', label: 'IT / EN', hint: t('app.lang', 'Lingua'), run: () => setLang(lang === 'it' ? 'en' : 'it') },
    ...(canUndo ? [{ id: 'undo', label: t('app.undo', 'Annulla'), hint: '⌘Z', run: () => undo() }] : []),
  ];

  const tryUnlock = async () => {
    const hash = await sha256Hex(lockPw);
    if (hash === lock.hash) {
      setUnlocked(true);
      setLockErr('');
      setLockPw('');
    } else {
      setLockErr(t('app.lockWrong', 'Password errata'));
    }
  };

  // blocco app con password locale (protegge le schede offline)
  if (lock.enabled && !unlocked) {
    return (
      <main>
        <div className="card" style={{ maxWidth: 360, margin: '80px auto' }}>
          <h3><Icon name="lock" size={15} /> {t('app.lockTitle', 'App bloccata')}</h3>
          <div className="muted" style={{ marginBottom: 8 }}>{t('app.lockDesc', 'Inserisci la password locale per aprire le tue schede.')}</div>
          <input
            type="password"
            value={lockPw}
            autoFocus
            onChange={(e) => setLockPw(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') tryUnlock(); }}
            placeholder={t('app.lockPh', 'Password locale')}
          />
          {lockErr && <div className="error" style={{ marginTop: 6 }}>{t('app.lockWrong', 'Password errata')}</div>}
          <div style={{ marginTop: 10 }}>
            <button className="primary" onClick={tryUnlock}>{t('app.lockBtn', 'Sblocca')}</button>
          </div>
        </div>
      </main>
    );
  }

  if (creating) {
    return <CreateForm onCancel={char ? () => setCreating(false) : undefined} />;
  }

  return (
    <>
      <header className="top">
        <span className="row">
          {char?.portrait && <img className="portrait" style={{ width: 36, height: 36 }} src={char.portrait} alt={char.name} />}
          <h1><span className="brand-badge"><Icon name="swords" size={16} /></span>D&D 5e{char ? ` — ${char.name}` : ''}</h1>
          {viewChar && (
            <>
              <span className="tag custom"><Icon name="eye" size={12} /> {t('app.viewing', 'stai vedendo la scheda di')} {viewLabel} ({t('app.readonly', 'sola lettura')})</span>
              <button onClick={() => setViewChar(null)} title={t('app.mySheetTitle', 'Torna alla tua scheda')}><Icon name="x" size={13} /> {t('app.mySheet', 'mia scheda')}</button>
            </>
          )}
          {!viewChar && sheets.length > 1 && char && (
            <select
              value={char.id}
              onChange={(e) => { selectSheet(e.target.value); setPage('scheda'); }}
              title={t('app.switcher', 'Cambia scheda: locali e campagne (separate)')}
              style={{ maxWidth: 220 }}
            >
              {sheets.map((s) => (
                <option key={s.id} value={s.id}>
                  {isCampaignSheetId(s.id)
                    ? `${campaignMeta[s.id.slice('campagna:'.length)]?.name ?? t('app.campaign', 'Campagna')}: ${s.name} (liv ${totalLevel(s)})`
                    : `${s.name} (liv ${totalLevel(s)})`}
                </option>
              ))}
            </select>
          )}
          {!viewChar && (
            <button onClick={() => setCreating(true)} title={t('cf.title', 'Crea un nuovo personaggio')}><Icon name="plus" size={14} /> {t('app.new', 'Nuovo')}</button>
          )}
          {!viewChar && (
            <button
              className={editing ? 'primary' : ''}
              onClick={() => setEditing((v) => !v)}
              title={editing ? t('app.editDoneTitle', 'Chiudi la modalità modifica') : t('app.editTitle', 'Modifica la scheda (campi editabili)')}
              aria-label={t('app.edit', 'Modifica')}
            >
              <Icon name="pencil" size={14} /> {editing ? t('app.editDone', 'Fatto') : t('app.edit', 'Modifica')}
            </button>
          )}
          {!viewChar && canUndo && (
            <button onClick={undo} title={t('app.undoTitle', "Annulla l'ultima modifica (Ctrl+Z)")} aria-label={t('app.undo', 'Annulla')}>
              <Icon name="undo" size={14} /> {t('app.undo', 'Annulla')}
            </button>
          )}
        </span>
        <span className="row">
          <span className="muted status" title={conn.phase === 'online' ? `Connesso a ${conn.campaign.name} (${conn.campaign.id})` : conn.phase === 'reconnecting' ? `Disconnesso da ${conn.campaign.name}: riconnessione automatica in corso (tentativo ${conn.attempt})\u2026` : 'Non connesso a nessuna campagna'}>
            {conn.phase === 'online'
              ? <><Icon name="wifi" size={13} /> {conn.campaign.name}</>
              : conn.phase === 'reconnecting'
                ? <><Icon name="offline" size={13} /> {t('app.reconnecting', 'disconnesso, riconnessione\u2026')} ({conn.attempt})</>
                : <><Icon name="offline" size={13} /> {t('app.offline', 'offline')}</>}
          </span>
          <span className="muted">{t('app.sheets', 'Gestore schede')}{sheets.length > 1 ? ` · ${sheets.length} ${t('app.sheetsCount', 'schede')}` : ''}</span>
          <button onClick={() => setLang(lang === 'it' ? 'en' : 'it')} title="IT / EN" aria-label="IT / EN"><Icon name="globe" size={14} /> {lang.toUpperCase()}</button>
          <button onClick={toggleTheme} title={t('app.theme', 'Cambia tema')} aria-label={t('app.theme', 'Cambia tema')}>{effTheme === 'dark' ? <Icon name="moon" size={14} /> : <Icon name="sun" size={14} />}</button>
          {!online && <span className="tag custom" title={t('app.noNet', 'Senza rete: l\'app funziona dalla cache (PWA offline)')}><Icon name="warn" size={14} /> {t('app.noNetShort', 'senza rete')}</span>}
          <button onClick={() => setPaletteOpen(true)} title={t('cmd.open', 'Comandi rapidi (Ctrl+K)')} aria-label={t('cmd.open', 'Comandi rapidi')}>
            <Icon name="search" size={14} /> <span className="kbd">⌘K</span>
          </button>
          <UpdateButton />
        </span>
      </header>
      <main>
        {!ready && (
          <div className="grid" style={{ maxWidth: 860 }} aria-label="caricamento">
            <div className="card"><div className="skeleton skel-line" /><div className="skeleton skel-line short" /></div>
            <div className="cols3 grid">
              {[0, 1, 2].map((i) => <div key={i} className="card"><div className="skeleton skel-box" /></div>)}
            </div>
          </div>
        )}
        {reminderBanner && (
          <div className="card" style={{ marginBottom: 10, borderColor: 'var(--accent)' }}>
            <Icon name="bell" size={14} /> <b>{reminderBanner.text}</b>
            <span className="muted"> — {new Date(reminderBanner.at).toLocaleString('it-IT', { dateStyle: 'short', timeStyle: 'short' })}</span>
            <button style={{ marginLeft: 8 }} onClick={() => setReminderBanner(null)}>{t('app.dismiss', 'Ok')}</button>
          </div>
        )}
        {news && (
          <div className="modal-bg" onClick={dismissNews}>
            <div className="modal" onClick={(e) => e.stopPropagation()}>
              <h2><Icon name="sparkles" size={16} /> {tf('app.newsTitle', 'Novità della v{version}', { version: news.version })}</h2>
              <ul style={{ paddingLeft: 18, lineHeight: 1.6 }}>
                {(lang === 'it' ? news.it : news.en).map((item, i) => <li key={i}>{item}</li>)}
              </ul>
              <div className="row" style={{ gap: 8 }}>
                <button onClick={() => { dismissNews(); setNewsAllOpen(true); }}>{t('app.newsAll', 'Vedi tutte le novità')}</button>
                <button className="primary" onClick={dismissNews}>{t('app.newsClose', 'Ho capito')}</button>
              </div>
            </div>
          </div>
        )}
        {viewChar && (
          <div className="card" style={{ marginBottom: 10, borderColor: 'var(--accent2)' }}>
            <Icon name="eye" size={13} /> {t('app.viewBanner1', 'Modalità vista: stai guardando la scheda di')} <b>{viewLabel}</b> {t('app.viewBanner2', 'come master — è sola lettura e si aggiorna in tempo reale. Per modificarla usa il pannello master in Campagna (azioni). Torna alla tua scheda con "mia scheda" in alto.')}
          </div>
        )}
        {effPage === 'scheda' && char ? (
          <>
            <nav className="tabs" aria-label={t('app.sheetTabs', 'Scheda')}>
              <button className="back" onClick={() => setPage('home')} title={t('nav.allSheetsTitle', 'Torna a tutte le schede (Home)')}>
                <Icon name="back" size={15} /> {t('tab.home', 'Home')}
              </button>
              <span className="tab-sep" aria-hidden="true" />
              {visibleSheet.map((tb, i) => (
                <button
                  key={tb.id}
                  aria-current={sheetTab === tb.id ? 'page' : undefined}
                  className={sheetTab === tb.id ? 'active' : ''}
                  onClick={() => setSheetTab(tb.id)}
                  aria-label={`${i + 1} — ${t(tb.key, tb.fb)}`}
                >
                  <Icon name={tb.icon} size={15} /> {t(tb.key, tb.fb)}
                </button>
              ))}
            </nav>
            <Suspense fallback={<div className="muted" style={{ padding: 20 }}>…</div>}>
              {sheetTab === 'panoramica' && <Overview editing={editing} />}
              {sheetTab === 'incantesimi' && <SpellsTab />}
              {sheetTab === 'inventario' && <InventoryTab />}
              {sheetTab === 'combattimento' && <CombatTab />}
            </Suspense>
          </>
        ) : (
          <>
            <nav className="tabs" aria-label={t('app.tabs', 'Menu principale')}>
              {visibleMain.map((p, i) => (
                <button
                  key={p.id}
                  aria-current={effPage === p.id ? 'page' : undefined}
                  className={effPage === p.id ? 'active' : ''}
                  onClick={() => setPage(p.id)}
                  aria-label={`${i + 1} — ${t(p.key, p.fb)}`}
                >
                  <Icon name={p.icon} size={15} /> {t(p.key, p.fb)}
                </button>
              ))}
            </nav>
            <Suspense fallback={<div className="muted" style={{ padding: 20 }}>…</div>}>
              {ready && effPage === 'home' && (
                <HomeTab
                  onAccount={() => setPage('account')}
                  onCreate={() => setCreating(true)}
                  onOnline={() => {
                    // senza schede non ha senso connettersi: proponi di crearne una
                    if (sheets.length === 0) {
                      if (window.confirm(t('home.needSheetOnline', 'Non hai ancora nessuna scheda: vuoi crearne una ora prima di connetterti online?'))) setCreating(true);
                    } else setPage('campagna');
                  }}
                  onOpenSheet={(id) => { selectSheet(id); setPage('scheda'); }}
                />
              )}
              {effPage === 'campagna' && <CampaignTab onGoAccount={() => setPage('account')} />}
              {effPage === 'p2p' && (
                <P2PCampaignsTab
                  onPlay={(id) => {
                    // "Riprendi" dalla tab campagne: torno in Campagna e avvio l'host con quello snapshot
                    requestResume(id);
                    setPage('campagna');
                  }}
                />
              )}
              {effPage === 'custom' && <CustomTab />}
              {effPage === 'account' && <AccountTab />}
            </Suspense>
          </>
        )}
      </main>
      <footer className="row" style={{ justifyContent: 'center', gap: 8, padding: '4px 0 0', fontSize: 11, color: 'var(--muted)' }}>
        <span className="tag">v{webPkg.version}</span>
        <button style={{ fontSize: 11, padding: '1px 8px' }} onClick={() => setNewsAllOpen(true)}>{t('app.newsBadge', 'Novità')}</button>
        <a href="https://github.com/Tecmat/5emanager/releases" target="_blank" rel="noreferrer" style={{ fontSize: 11, color: 'var(--muted)' }}>
          {t('app.releases', 'Release')}
        </a>
        <a href="https://github.com/Tecmat/5emanager/blob/main/CHANGELOG.md" target="_blank" rel="noreferrer" style={{ fontSize: 11, color: 'var(--muted)' }}>
          CHANGELOG
        </a>
      </footer>
      {newsAllOpen && <NewsPage onClose={() => setNewsAllOpen(false)} />}
      {ready && !creating && sheets.length === 0 && !onboarded && !viewChar && (
        <Onboarding
          onDone={() => setOnboarded(true)}
          onOpenCreate={() => {
            try { localStorage.setItem(ONBOARD_KEY, '1'); } catch { /* quota */ }
            setOnboarded(true);
            setCreating(true);
          }}
        />
      )}
      {paletteOpen && <CommandPalette commands={commands} onClose={() => setPaletteOpen(false)} />}
      {lastPush && lastPush.at > pushSeen && (
        <div
          role="alert"
          style={{ position: 'fixed', top: 'calc(12px + var(--safe-top, env(safe-area-inset-top, 0px)))', left: '50%', transform: 'translateX(-50%)', zIndex: 96, padding: '8px 14px', borderRadius: 10, background: 'var(--panel2)', border: '1px solid var(--warn)', fontSize: 13, maxWidth: 420 }}
          onClick={() => setPushSeen(lastPush.at)}
        >
          ⏰ <b>{t('app.pushReminder', 'Promemoria scaduto')}:</b> {lastPush.text}
        </div>
      )}
      {rollToast && (
        <div role="status" style={{ position: 'fixed', bottom: 'calc(12px + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))', left: '50%', transform: 'translateX(-50%)', zIndex: 95, padding: '8px 14px', borderRadius: 10, background: 'var(--panel2)', border: '1px solid var(--accent)', fontSize: 14 }}>
          🎲 {rollToast}
        </div>
      )}
      {tourStep !== null && (
        <Tour
          pages={[...visibleMain.map((p) => p.id as Page), ...(char ? ['scheda' as Page] : [])]}
          step={tourStep}
          onNext={() => {
            const pages: Page[] = [...visibleMain.map((p) => p.id as Page), ...(char ? ['scheda' as Page] : [])];
            const next = tourStep + 1;
            if (next >= pages.length) {
              try { localStorage.setItem(TOUR_KEY, '1'); } catch { /* ignore */ }
              setTourStep(null);
            } else {
              setPage(pages[next]);
              setTourStep(next);
            }
          }}
          onSkip={() => { try { localStorage.setItem(TOUR_KEY, '1'); } catch { /* ignore */ } setTourStep(null); }}
        />
      )}
      {shouldShowClientSetup(setupDone) && (
        <SetupPage onDone={() => {
          try { localStorage.setItem(SETUP_KEY, '1'); } catch { /* quota */ }
          setSetupDone(true);
        }} />
      )}
    </>
  );
}
