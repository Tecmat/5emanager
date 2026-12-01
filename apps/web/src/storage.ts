import { idbGet, idbSet } from './idb.js';

/**
 * Storage ibrido: IndexedDB come primario (molto più capiente di localStorage,
 * ideale per i ritratti), localStorage come fallback e per la migrazione.
 * - loadJSON: legge da IDB; se manca, da localStorage (e lo copia in IDB)
 * - saveJSON: scrive su IDB; se fallisce (quota/privacy), ripiega su localStorage
 */

export async function loadJSON<T>(key: string): Promise<T | undefined> {
  try {
    const v = await idbGet<T>(key);
    if (v !== undefined) return v;
  } catch { /* IDB non disponibile: uso localStorage */ }
  try {
    const raw = localStorage.getItem(key);
    if (raw == null) return undefined;
    const parsed = JSON.parse(raw) as T;
    // migra in IDB (best effort)
    try { await idbSet(key, parsed); } catch { /* ignora */ }
    return parsed;
  } catch {
    return undefined;
  }
}

/** ritorna true se il valore è finito su IndexedDB */
export async function saveJSON(key: string, value: unknown): Promise<boolean> {
  try {
    await idbSet(key, value);
    return true;
  } catch {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return false;
    } catch {
      return false;
    }
  }
}

/**
 * Migrazione: copia su IndexedDB tutte le chiavi `dnd5e.*` presenti in localStorage
 * che non sono già in IDB (localStorage resta solo come cache/migrazione).
 * Ritorna il numero di chiavi migrate. Chiamata una volta all'avvio.
 */
export async function migrateLocalStorageToIdb(): Promise<number> {
  let n = 0;
  try {
    const keys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith('dnd5e.')) keys.push(k);
    }
    for (const k of keys) {
      const existing = await idbGet(k).catch(() => undefined);
      if (existing !== undefined) continue;
      const raw = localStorage.getItem(k);
      if (raw == null) continue;
      try {
        await idbSet(k, JSON.parse(raw));
        n++;
      } catch { /* valore non JSON: copialo grezzo come stringa */ try { await idbSet(k, raw); n++; } catch { /* ignora */ } }
    }
  } catch { /* localStorage/IDB non disponibili: niente migrazione */ }
  return n;
}
