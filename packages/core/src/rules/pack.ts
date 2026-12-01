import type {
  ArmorDef,
  BackgroundDef,
  ClassDef,
  EnemyDef,
  FeatDef,
  RaceDef,
  SpellDef,
  SubclassDef,
  WeaponDef,
} from '../types.js';
import type { Registry, SrdData } from '../registry.js';
import { exportCustomContent } from '../registry.js';
import {
  addCustomArmor,
  addCustomBackground,
  addCustomClass,
  addCustomEnemy,
  addCustomFeat,
  addCustomRace,
  addCustomSpell,
  addCustomSubclass,
  addCustomWeapon,
} from '../custom.js';

/**
 * Pacchetti di contenuti custom (".5epack"): JSON con envelope versionato.
 * v1: { format: '5epack', version: 1, app, exportedAt, data: SrdData(custom) }.
 * L'import accetta anche il formato legacy (SrdData nudo, senza envelope).
 */
export const PACK_FORMAT = '5epack';
export const PACK_VERSION = 1;
export const PACK_APP = '5emanager';

export interface PackFile {
  format: typeof PACK_FORMAT;
  version: number;
  app: string;
  exportedAt: string;
  data: SrdData;
}

/** esporta tutti i contenuti custom del registro come pacchetto .5epack versionato */
export function exportPack(reg: Registry): PackFile {
  return {
    format: PACK_FORMAT,
    version: PACK_VERSION,
    app: PACK_APP,
    exportedAt: new Date().toISOString(),
    data: exportCustomContent(reg),
  };
}

export interface PackImportResult {
  ok: boolean;
  /** numero di contenuti aggiunti al registro */
  added: number;
  /** id già presenti (saltati) */
  skipped: string[];
  /** errori di validazione, uno per contenuto rifiutato */
  errors: string[];
}

function arr<T>(v: unknown): T[] {
  return Array.isArray(v) ? (v as T[]) : [];
}

/**
 * Importa un pacchetto .5epack nel registro. Ogni contenuto viene validato e
 * marcato source:'custom'; i duplicati (id già presenti) vengono saltati e
 * segnalati, gli errori non bloccano il resto del pacchetto.
 */
export function importPackData(reg: Registry, raw: unknown): PackImportResult {
  const res: PackImportResult = { ok: false, added: 0, skipped: [], errors: [] };
  if (typeof raw !== 'object' || raw === null) {
    res.errors.push('Pacchetto non valido: non è un oggetto JSON');
    return res;
  }
  let data: unknown = raw;
  const env = raw as { format?: unknown; version?: unknown; data?: unknown };
  if (env.format === PACK_FORMAT) {
    if (typeof env.version !== 'number' || env.version > PACK_VERSION) {
      res.errors.push(`Versione del pacchetto non supportata: ${String(env.version)} (max ${PACK_VERSION})`);
      return res;
    }
    data = env.data;
  }
  if (typeof data !== 'object' || data === null) {
    res.errors.push('Pacchetto non valido: campo "data" mancante');
    return res;
  }
  const d = data as Partial<SrdData> & Record<string, unknown>;
  const take = <T extends { id: string }>(
    list: T[],
    add: (item: T) => { ok: boolean; errors: string[] },
    label: string,
  ) => {
    for (const item of list) {
      if (!item || typeof item.id !== 'string') {
        res.errors.push(`${label}: voce senza id valido`);
        continue;
      }
      const r = add(item);
      if (r.ok) res.added++;
      else if (r.errors.some((e) => e.includes('esiste già'))) res.skipped.push(item.id);
      else res.errors.push(`${label} '${item.id}': ${r.errors.join('; ')}`);
    }
  };
  take(arr<SpellDef>(d.spells), (s) => addCustomSpell(reg, s), 'Incantesimo');
  take(arr<WeaponDef>(d.weapons), (w) => addCustomWeapon(reg, w), 'Arma');
  take(arr<ArmorDef>(d.armors), (a) => addCustomArmor(reg, a), 'Armatura');
  take(arr<EnemyDef>(d.enemies), (e) => addCustomEnemy(reg, e), 'Nemico');
  take(arr<FeatDef>(d.feats), (f) => addCustomFeat(reg, f), 'Talento');
  take(arr<RaceDef>(d.races), (r) => addCustomRace(reg, r), 'Razza');
  take(arr<SubclassDef>(d.subclasses), (s) => addCustomSubclass(reg, s), 'Archetipo');
  take(arr<ClassDef>(d.classes), (c) => addCustomClass(reg, c), 'Classe');
  take(arr<BackgroundDef>(d.backgrounds), (b) => addCustomBackground(reg, b), 'Background');
  // stili di combattimento: solo se non già presenti (non hanno validazione dedicata)
  for (const fs of arr<{ id: string }>(d.fightingStyles)) {
    if (fs && typeof fs.id === 'string' && !reg.fightingStyles.has(fs.id)) {
      reg.fightingStyles.set(fs.id, fs as never);
      res.added++;
    } else if (fs?.id) res.skipped.push(fs.id);
  }
  res.ok = res.errors.length === 0;
  return res;
}
