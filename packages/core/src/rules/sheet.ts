import type { Ability, Character } from '../types.js';
import type { Registry } from '../registry.js';
import { MAX_ATTUNEMENT } from './inventory.js';
import { armorClass } from './derived.js';

/** imposta un punteggio caratteristica registrando la modifica nello storico (audit log, max 100 voci) */
export function setAbilityScore(char: Character, ability: Ability, value: number, cause = 'edit'): Character {
  const from = char.abilityScores[ability];
  if (from === value) return char;
  const entry = { at: new Date().toISOString(), ability, from, to: value, cause };
  const abilityHistory = [...(char.abilityHistory ?? []), entry].slice(-100);
  return {
    ...char,
    abilityScores: { ...char.abilityScores, [ability]: value },
    abilityHistory,
    updatedAt: new Date().toISOString(),
  };
}

/** true se il PG ha raggiunto il limite di sintonizzazione (a meno di house-rule) */
export function attunementLimitReached(char: Character): boolean {
  if (char.houseRules?.bypassAttunementLimit) return false;
  return char.inventory.filter((i) => i.attuned).length >= MAX_ATTUNEMENT;
}

/**
 * applica danni al PG tenendo conto di immunità/resistenze/vulnerabilità al tipo di danno.
 * Ritorna i danni effettivamente inflitti.
 */
export function applyDamageToChar(char: Character, amount: number, damageType?: string, reg?: Registry): { character: Character; applied: number } {
  const t = (damageType ?? '').toLowerCase();
  const immunities = (char.damageImmunities ?? []).map((s) => s.toLowerCase());
  const resistances = (char.damageResistances ?? []).map((s) => s.toLowerCase());
  const vulnerabilities = (char.damageVulnerabilities ?? []).map((s) => s.toLowerCase());
  let applied = amount;
  if (t && immunities.some((i) => t.includes(i) || i.includes(t))) applied = 0;
  else if (t && vulnerabilities.some((v) => t.includes(v) || v.includes(t))) applied = amount * 2;
  else if (t && resistances.some((r) => t.includes(r) || r.includes(t))) applied = Math.floor(amount / 2);
  // 196: armatura come riduzione del danno (CA - 10) invece di sola CA
  if (char.houseRules?.armorAsDr && reg) applied = Math.max(0, applied - Math.max(0, armorClass(char, reg).ac - 10));
  applied = Math.max(0, applied);
  const current = Math.max(0, char.hp.current - applied);
  return { character: { ...char, hp: { ...char.hp, current }, updatedAt: new Date().toISOString() }, applied };
}

/** true se il PG è immune alla condizione data */
export function isConditionImmune(char: Character, condition: string): boolean {
  const c = condition.toLowerCase();
  return (char.conditionImmunities ?? []).map((s) => s.toLowerCase()).some((i) => c.includes(i) || i.includes(c));
}

/** velocità da mostrare: base + alternative presenti */
export function allSpeeds(char: Character, base: number): { base: number; fly?: number; swim?: number; climb?: number } {
  return { base, ...(char.speeds ?? {}) };
}
