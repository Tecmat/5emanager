import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  createRegistry,
  duplicateCharacter,
  loadData,
  migrateCharacter,
  type Character,
  type Registry,
  type SrdData,
} from '@dnd5e/core';
import { SRD_DATA, createSrdRegistry } from '@dnd5e/data-srd';
import { applyOverridesToRegistry, countOverrides, loadOverrides } from './srdOverrides.js';
import { loadJSON, saveJSON } from './storage.js';
import { clearVersions, saveVersion } from './versions.js';
import { getLang, storeLang, t as translate, tf as translateF, type Lang } from './i18n.js';

export const SHEETS_KEY = 'dnd5e.sheets.v2';

/** sync live fra le tab aperte sulla stessa app: BroadcastChannel sullo stato delle schede */
const SYNC_CHANNEL = 'dnd5e.store.v1';
const newTabId = () => Math.random().toString(36).slice(2) + Date.now().toString(36);
/** un canale per provider (= per tab): il BroadcastChannel non recapita i messaggi allo stesso oggetto mittente */
function createSyncChannel(): BroadcastChannel | null {
  try {
    return typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(SYNC_CHANNEL) : null;
  } catch {
    return null;
  }
}
const LEGACY_CHAR_KEY = 'dnd5e.character.v1';
export const CUSTOM_KEY = 'dnd5e.custom.v1';

/** id della scheda "di campagna": separata da quella locale, così il multigiocatore non la tocca */
export function campaignSheetId(campaignId: string): string {
  return `campagna:${campaignId}`;
}
export function isCampaignSheetId(id: string): boolean {
  return id.startsWith('campagna:');
}

interface SheetStoreData {
  activeId: string | null;
  sheets: Record<string, Character>;
  /** nome/ultima connessione delle campagne viste: campaignId -> { name, server? } */
  campaignMeta?: Record<string, { name: string; server?: string }>;
  /** id delle schede "preferite" (pin in Home, mostrate in cima) */
  pinned?: string[];
}

/** aggiornamento dello store: valore oppure funzione del precedente (così persist multipli nello stesso handler si compongono) */
type SheetStoreUpdate = SheetStoreData | ((prev: SheetStoreData) => SheetStoreData);

function migrateSheets(data: SheetStoreData): SheetStoreData {
  const sheets: Record<string, Character> = {};
  for (const [id, c] of Object.entries(data.sheets ?? {})) sheets[id] = migrateCharacter(c);
  // se la scheda attiva manca (o non è mai stata impostata), seleziona la più recente:
  // così le tab di scheda non restano mai bloccate a vuoto
  let activeId = data.activeId ?? null;
  if (!activeId || !sheets[activeId]) {
    const rest = Object.values(sheets).sort((a, b) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? ''));
    activeId = rest[0]?.id ?? null;
  }
  return { activeId, sheets, campaignMeta: data.campaignMeta ?? {}, pinned: data.pinned ?? [] };
}

/** carica le schede da IndexedDB (fallback localStorage) e migra dalla v1 */
async function loadSheetsAsync(): Promise<SheetStoreData> {
  const stored = await loadJSON<SheetStoreData>(SHEETS_KEY);
  if (stored && stored.sheets) return migrateSheets(stored);
  try {
    const legacy = localStorage.getItem(LEGACY_CHAR_KEY);
    if (legacy) {
      const c = migrateCharacter(JSON.parse(legacy) as Character);
      const d: SheetStoreData = { activeId: c.id, sheets: { [c.id]: c } };
      saveJSON(SHEETS_KEY, d);
      localStorage.removeItem(LEGACY_CHAR_KEY);
      return d;
    }
  } catch { /* ignora */ }
  return { activeId: null, sheets: {}, campaignMeta: {} };
}

interface Store {
  reg: Registry;
  /** true quando le schede sono state caricate da IndexedDB (per skeleton di caricamento) */
  ready: boolean;
  /** personaggio "in vista" (es. scheda di un giocatore vista dal master): se impostato, char punterà a lui */
  viewChar: Character | null;
  viewLabel: string | null;
  setViewChar: (c: Character | null, label?: string | null) => void;
  char: Character | null;
  sheets: Character[];
  setChar: (c: Character) => void;
  createSheet: (c: Character) => void;
  importSheets: (list: Character[]) => void;
  selectSheet: (id: string | null) => void;
  /** id delle schede preferite (pin in Home) */
  pinned: string[];
  togglePin: (id: string) => void;
  /** duplica una scheda senza aprirla e senza cambiare la scheda attiva (opz. nuovo nome) */
  duplicateSheet: (id: string, newName?: string) => void;
  deleteSheet: (id: string) => void;
  resetChar: () => void;
  /** scheda dedicata a una campagna (id 'campagna:<id>'): null se non esiste ancora */
  getCampaignSheet: (campaignId: string) => Character | null;
  /** crea/aggiorna la scheda di campagna (copia separata: la locale resta intacta) */
  setCampaignSheet: (campaignId: string, c: Character | null) => void;
  campaignMeta: Record<string, { name: string; server?: string }>;
  setCampaignMeta: (campaignId: string, meta: { name: string; server?: string }) => void;
  reloadCustom: () => void;
  customCount: number;
  /** numero di override delle regole base (SRD) attivi e ricaricamento a caldo */
  srdOverrideCount: number;
  reloadSrdOverrides: () => void;
  /** annulla l'ultima modifica alla scheda attiva (snapshot in memoria, max 30) */
  undo: () => void;
  canUndo: boolean;
  /** salva uno snapshot persistente della scheda attiva (versionamento) */
  snapshotActive: (label: string) => void;
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (key: string, fallback?: string) => string;
  tf: (key: string, fallback: string, vars: Record<string, string | number>) => string;
}

const StoreCtx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const reg = useMemo<Registry>(() => {
    return createSrdRegistry();
  }, []);

  const [data, setData] = useState<SheetStoreData>({ activeId: null, sheets: {}, campaignMeta: {} });
  const syncChannelRef = useRef<BroadcastChannel | null>(null);
  if (syncChannelRef.current === null) syncChannelRef.current = createSyncChannel();
  const tabIdRef = useRef('');
  if (!tabIdRef.current) tabIdRef.current = newTabId();
  const applyingRemoteRef = useRef(false);
  // ref sempre sincronizzato con data: due persist nello stesso handler React (es. createSheet +
  // selectSheet nel "Clona" delle pregen) devono comporsi, non sovrascriversi con la closure stantia
  const dataRef = useRef(data);
  useEffect(() => { dataRef.current = data; });
  const [ready, setReady] = useState(false);
  const [customCount, setCustomCount] = useState(0);
  const [srdOverrideCount, setSrdOverrideCount] = useState(0);
  const reloadSrdOverrides = () => {
    loadOverrides().then((o) => {
      setSrdOverrideCount(countOverrides(o));
      applyOverridesToRegistry(reg, o);
      setCustomCount((c) => c + 1); // forza rerender dei componenti che leggono reg
    }).catch(() => {});
  };
  const [lang, setLangState] = useState<Lang>(getLang);

  useEffect(() => {
    loadSheetsAsync().then((d) => {
      setData(d);
      setReady(true);
    });
  }, []);

  // sync live 2+ tab: quando un'altra tab salva, applique qui lo stesso stato
  useEffect(() => {
    const ch = syncChannelRef.current;
    if (!ch) return;
    const onMsg = (e: MessageEvent) => {
      const m = e.data as { type?: string; from?: string; data?: SheetStoreData } | undefined;
      if (!m || m.type !== 'state' || m.from === tabIdRef.current || !m.data) return;
      applyingRemoteRef.current = true;
      try {
        persist(() => m.data as SheetStoreData);
      } finally {
        applyingRemoteRef.current = false;
      }
    };
    ch.addEventListener('message', onMsg);
    return () => { ch.removeEventListener('message', onMsg); ch.close(); syncChannelRef.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const persist = (update: SheetStoreUpdate) => {
    const d = typeof update === 'function' ? update(dataRef.current) : update;
    dataRef.current = d;
    setData(d);
    if (!applyingRemoteRef.current) {
      try { syncChannelRef.current?.postMessage({ type: 'state', from: tabIdRef.current, at: Date.now(), data: d }); } catch { /* best effort */ }
    }
    saveJSON(SHEETS_KEY, d)
      .then((ok) => { if (!ok) alert("Archiviazione piena: il ritratto è troppo grande? Riprova con un'immagine più piccola."); })
      .catch(() => {});
  };

  const loadCustom = () => {
    loadJSON<SrdData>(CUSTOM_KEY).then((stored) => {
      if (!stored) return;
      const data = stored;
      const fresh = createRegistry();
      loadData(fresh, SRD_DATA);
      loadData(fresh, data);
      for (const [k, v] of fresh.classes) reg.classes.set(k, v);
      for (const [k, v] of fresh.subclasses) reg.subclasses.set(k, v);
      for (const [k, v] of fresh.races) reg.races.set(k, v);
      for (const [k, v] of fresh.spells) reg.spells.set(k, v);
      for (const [k, v] of fresh.weapons) reg.weapons.set(k, v);
      for (const [k, v] of fresh.armors) reg.armors.set(k, v);
      for (const [k, v] of fresh.feats) reg.feats.set(k, v);
      for (const [k, v] of fresh.enemies) reg.enemies.set(k, v); // nemici custom riutilizzabili dal master
      for (const [k, v] of fresh.fightingStyles) reg.fightingStyles.set(k, v);
      setCustomCount(
        fresh.spells.size + fresh.weapons.size + fresh.armors.size + fresh.classes.size +
        fresh.subclasses.size + fresh.races.size + fresh.feats.size + fresh.enemies.size + fresh.fightingStyles.size -
        (SRD_DATA.spells.length + SRD_DATA.weapons.length + SRD_DATA.armors.length + SRD_DATA.classes.length +
          SRD_DATA.subclasses.length + SRD_DATA.races.length + SRD_DATA.feats.length +
          (SRD_DATA.enemies?.length ?? 0) + (SRD_DATA.fightingStyles?.length ?? 0)),
      );
    }).catch(() => { /* ignora custom corrotti */ });
  };

  useEffect(() => {
    loadCustom();
    reloadSrdOverrides();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [viewChar, setViewCharState] = useState<Character | null>(null);
  const [viewLabel, setViewLabel] = useState<string | null>(null);
  const histRef = useRef<Character[]>([]);
  const lastAutoVersionRef = useRef<Record<string, number>>({});
  const [canUndo, setCanUndo] = useState(false);
  const setViewChar = (c: Character | null, label?: string | null) => {
    setViewCharState(c);
    setViewLabel(c ? (label ?? c.name) : null);
  };

  const ownChar = (data.activeId && data.sheets[data.activeId]) || null;
  // in modalità vista (master che guarda un giocatore) char è la scheda vista, in sola lettura
  const char = viewChar ?? ownChar;

  const sheets = useMemo(
    () => Object.values(data.sheets).sort((a, b) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? '')),
    [data],
  );

  const setChar = (c: Character) => {
    if (viewChar) return; // sola lettura in modalità vista
    if (!data.activeId) return;
    const prev = data.sheets[data.activeId];
    if (prev && prev !== c) {
      histRef.current = [...histRef.current.slice(-29), prev];
      setCanUndo(true);
      // snapshot automatico persistente: max una volta ogni ora di modifiche,
      // più una snapshot giornaliera (una per giorno, la prima modifica del giorno)
      const now = Date.now();
      const lastAuto = lastAutoVersionRef.current[data.activeId] ?? 0;
      const dayKey = new Date(now).toISOString().slice(0, 10);
      const lastDay = lastAuto ? new Date(lastAuto).toISOString().slice(0, 10) : '';
      if (now - lastAuto > 60 * 60 * 1000 || dayKey !== lastDay) {
        lastAutoVersionRef.current[data.activeId] = now;
        void saveVersion(data.activeId, prev, dayKey !== lastDay ? 'auto (giornaliera)' : 'auto');
      }
    }
    persist((d) => (d.activeId ? { ...d, sheets: { ...d.sheets, [d.activeId]: c } } : d));
  };

  const snapshotActive = (label: string) => {
    const cur = data.activeId ? data.sheets[data.activeId] : undefined;
    if (cur) void saveVersion(data.activeId!, cur, label);
  };

  const undo = () => {
    if (!data.activeId) return;
    const prev = histRef.current.pop();
    if (!prev) return;
    setCanUndo(histRef.current.length > 0);
    persist((d) => (d.activeId ? { ...d, sheets: { ...d.sheets, [d.activeId]: prev } } : d));
  };

  const createSheet = (c: Character) => {
    persist((d) => ({ ...d, activeId: c.id, sheets: { ...d.sheets, [c.id]: c } }));
  };

  /** importa una lista di schede (merge per id) */
  const importSheets = (list: Character[]) => {
    persist((d) => {
      const sheets = { ...d.sheets };
      for (const c of list) sheets[c.id] = migrateCharacter(c);
      return { ...d, activeId: d.activeId ?? list[0]?.id ?? null, sheets };
    });
  };

  const selectSheet = (id: string | null) => {
    persist((d) => ({ ...d, activeId: id }));
  };

  const togglePin = (id: string) => {
    persist((d) => {
      const pinned = d.pinned ?? [];
      return { ...d, pinned: pinned.includes(id) ? pinned.filter((x) => x !== id) : [...pinned, id] };
    });
  };

  const duplicateSheet = (id: string, newName?: string) => {
    persist((d) => {
      const src = d.sheets[id];
      if (!src) return d;
      const copy = duplicateCharacter(src);
      const name = newName?.trim();
      if (name) copy.name = name;
      return { ...d, sheets: { ...d.sheets, [copy.id]: copy } };
    });
  };

  const getCampaignSheet = (campaignId: string): Character | null => data.sheets[campaignSheetId(campaignId)] ?? null;

  const setCampaignSheet = (campaignId: string, c: Character | null) => {
    const id = campaignSheetId(campaignId);
    persist((d) => {
      const sheets = { ...d.sheets };
      if (c) sheets[id] = { ...c, id };
      else delete sheets[id];
      return { ...d, sheets };
    });
  };

  const setCampaignMeta = (campaignId: string, meta: { name: string; server?: string }) => {
    persist((d) => ({ ...d, campaignMeta: { ...(d.campaignMeta ?? {}), [campaignId]: meta } }));
  };

  const deleteSheet = (id: string) => {
    void clearVersions(id);
    persist((d) => {
      const nextSheets = { ...d.sheets };
      delete nextSheets[id];
      let activeId = d.activeId;
      if (activeId === id) {
        const rest = Object.values(nextSheets).sort((a, b) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? ''));
        activeId = rest[0]?.id ?? null;
      }
      return { ...d, activeId, sheets: nextSheets };
    });
  };

  const value: Store = {
    reg,
    ready,
    viewChar,
    viewLabel,
    setViewChar,
    char,
    sheets,
    setChar,
    createSheet,
    importSheets,
    selectSheet,
    pinned: data.pinned ?? [],
    togglePin,
    duplicateSheet,
    deleteSheet,
    resetChar: () => { const id = dataRef.current.activeId; if (id) deleteSheet(id); },
    getCampaignSheet,
    setCampaignSheet,
    campaignMeta: data.campaignMeta ?? {},
    setCampaignMeta,
    reloadCustom: loadCustom,
    customCount,
    srdOverrideCount,
    reloadSrdOverrides,
    undo,
    canUndo,
    snapshotActive,
    lang,
    setLang: (l: Lang) => { storeLang(l); setLangState(l); },
    t: (key: string, fallback?: string) => translate(lang, key, fallback),
    tf: (key: string, fallback: string, vars: Record<string, string | number>) => translateF(lang, key, fallback, vars),
  };
  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>;
}

export function useStore(): Store {
  const ctx = useContext(StoreCtx);
  if (!ctx) throw new Error('useStore fuori dal provider');
  return ctx;
}

export function persistCustom(data: SrdData): void {
  saveJSON(CUSTOM_KEY, data)
    .then((ok) => { if (!ok) alert('Archiviazione piena: salvataggio dei contenuti custom fallito.'); })
    .catch(() => {});
}
