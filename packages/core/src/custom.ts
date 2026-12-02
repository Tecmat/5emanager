import type { ArmorDef, BackgroundDef, ClassDef, EnemyDef, FeatDef, RaceDef, SpellDef, SubclassDef, WeaponDef } from './types.js';
import type { Registry, SrdData } from './registry.js';
import { avgDice } from './rules/dice.js';
import { srdBaselineDamage } from './rules/spells.js';
import {
  validateArmorDef,
  validateBackgroundDef,
  validateClassDef,
  validateEnemyDef,
  validateFeatDef,
  validateRaceDef,
  validateSpellDef,
  validateSubclassDef,
  validateWeaponDef,
} from './validate.js';

export interface AddResult<T> {
  ok: boolean;
  errors: string[];
  value?: T;
}

function register<T extends { id: string }>(map: Map<string, T>, item: T, errors: string[], label: string): AddResult<T> {
  if (errors.length > 0) return { ok: false, errors };
  if (map.has(item.id)) return { ok: false, errors: [`${label} con id '${item.id}' esiste già`] };
  map.set(item.id, item);
  return { ok: true, errors: [], value: item };
}

export function addCustomSpell(reg: Registry, spell: SpellDef): AddResult<SpellDef> {
  const s = { ...spell, source: 'custom' as const };
  return register(reg.spells, s, validateSpellDef(s), 'Incantesimo');
}

export function addCustomWeapon(reg: Registry, weapon: WeaponDef): AddResult<WeaponDef> {
  const w = { ...weapon, source: 'custom' as const };
  return register(reg.weapons, w, validateWeaponDef(w), 'Arma');
}

export function addCustomArmor(reg: Registry, armor: ArmorDef): AddResult<ArmorDef> {
  const a = { ...armor, source: 'custom' as const };
  return register(reg.armors, a, validateArmorDef(a), 'Armatura');
}

export function addCustomClass(reg: Registry, cls: ClassDef): AddResult<ClassDef> {
  const c = { ...cls, source: 'custom' as const };
  return register(reg.classes, c, validateClassDef(c), 'Classe');
}

export function addCustomSubclass(reg: Registry, sub: SubclassDef): AddResult<SubclassDef> {
  const s = { ...sub, source: 'custom' as const };
  const ids = new Set(reg.classes.keys());
  return register(reg.subclasses, s, validateSubclassDef(s, ids), 'Archetipo');
}

export function addCustomRace(reg: Registry, race: RaceDef): AddResult<RaceDef> {
  const r = { ...race, source: 'custom' as const };
  return register(reg.races, r, validateRaceDef(r), 'Razza');
}

export function addCustomFeat(reg: Registry, feat: FeatDef): AddResult<FeatDef> {
  const f = { ...feat, source: 'custom' as const };
  return register(reg.feats, f, validateFeatDef(f), 'Talento');
}

export function addCustomEnemy(reg: Registry, enemy: EnemyDef): AddResult<EnemyDef> {
  const e = { ...enemy, source: 'custom' as const };
  return register(reg.enemies, e, validateEnemyDef(e), 'Nemico');
}

export function addCustomBackground(reg: Registry, bg: BackgroundDef): AddResult<BackgroundDef> {
  const b = { ...bg, source: 'custom' as const };
  return register(reg.backgrounds, b, validateBackgroundDef(b), 'Background');
}

/** 154: lint dei contenuti custom — warning di bilanciamento (danno medio vs baseline SRD, CA nemici) */
export function lintCustomContent(data: Partial<SrdData>, reg: Registry): string[] {
  const out: string[] = [];
  for (const sp of data.spells ?? []) {
    if (!sp.damage) continue;
    const base = srdBaselineDamage(reg, sp.level);
    const avg = avgDice(sp.damage);
    if (base !== null && avg !== null && avg > base * 1.5) {
      out.push(`${sp.name}: danno medio ${avg.toFixed(1)} molto sopra la baseline SRD del livello ${sp.level} (${base.toFixed(1)})`);
    }
  }
  for (const e of data.enemies ?? []) {
    if (e.ac !== undefined && (e.ac < 5 || e.ac > 25)) out.push(`${e.name}: CA ${e.ac} insolita (range tipico 5-25)`);
  }
  return out;
}

/** 155: merge di due set di contenuti custom con stratégie sui conflitti per id */
export function mergeCustomData(existing: Partial<SrdData>, incoming: Partial<SrdData>, strategy: 'replace' | 'keep' | 'skip' = 'skip'): { merged: Partial<SrdData>; conflicts: string[] } {
  const conflicts: string[] = [];
  const merged: Partial<SrdData> = {};
  const keys = Object.keys(existing) as (keyof SrdData)[];
  for (const k of new Set([...keys, ...(Object.keys(incoming) as (keyof SrdData)[])])) {
    const a = (existing[k] ?? []) as { id: string }[];
    const b = (incoming[k] ?? []) as { id: string }[];
    const map = new Map<string, unknown>();
    for (const x of a) map.set(x.id, x);
    for (const x of b) {
      if (map.has(x.id)) {
        conflicts.push(`${k}:${x.id}`);
        if (strategy === 'replace') map.set(x.id, x);
        // keep/skip: resta il vecchio
      } else map.set(x.id, x);
    }
    (merged as Record<string, unknown>)[k] = [...map.values()];
  }
  return { merged, conflicts };
}

/** 156: modifica batch dello stesso campo su più incantesimi custom */
export function batchPatchSpells(spells: SpellDef[], ids: string[], patch: Partial<SpellDef>): SpellDef[] {
  return spells.map((s) => (ids.includes(s.id) ? { ...s, ...patch, id: s.id } : s));
}

/** 158: filtro per tag sui contenuti custom */
export function filterByTag<T extends { tags?: string[] }>(items: T[], tag: string): T[] {
  if (!tag) return items;
  return items.filter((i) => (i.tags ?? []).includes(tag));
}
