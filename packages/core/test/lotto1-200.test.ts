import { describe, expect, it } from 'vitest';
import {
  applyDamageToChar,
  attunementLimitReached,
  createCharacter,
  isConditionImmune,
  maxHp,
  setAbilityScore,
  type Character,
  type Registry,
} from '../src/index.js';
import { createSrdRegistry } from '@dnd5e/data-srd';

function makeFighter(reg: Registry): Character {
  const res = createCharacter({
    name: 'Aldric',
    raceId: 'human',
    subraceId: 'human-standard',
    classId: 'fighter',
    abilityScores: { str: 16, dex: 14, con: 15, int: 10, wis: 12, cha: 8 },
    skillChoices: ['athletics', 'perception'],
  }, reg);
  if (!res.character) throw new Error('creazione fallita: ' + res.errors.join(', '));
  return res.character;
}

describe('Backlog 200 — Lotto 1 (scheda & progressione)', () => {
  const reg = createSrdRegistry();

  it('101: setAbilityScore registra lo storico (from/to/causa)', () => {
    let c = makeFighter(reg);
    c = setAbilityScore(c, 'str', 18, 'ASI livello 4');
    expect(c.abilityScores.str).toBe(18);
    expect(c.abilityHistory).toHaveLength(1);
    expect(c.abilityHistory![0]).toMatchObject({ ability: 'str', from: 16 + 1, to: 18, cause: 'ASI livello 4' });
    // stesso valore: nessuna voce
    const same = setAbilityScore(c, 'str', 18);
    expect(same.abilityHistory).toHaveLength(1);
  });

  it('102: house-rule maxHpDice -> tutti i dadi vita al massimo', () => {
    let c = makeFighter(reg);
    // 2 dadi vita: il primo è sempre massimo (regola base), il secondo è il tiro
    c = { ...c, classLevels: [{ classId: 'fighter', level: 2, hitDiceRolled: [10, 3] }], houseRules: { ...c.houseRules, maxHpDice: false } };
    const conMod = Math.floor((c.abilityScores.con - 10) / 2);
    const rolled = maxHp(c, reg);
    expect(rolled).toBe(10 + 3 + conMod * 2); // primo dado max + tiro 3 + mod Cos
    c = { ...c, houseRules: { ...c.houseRules, maxHpDice: true } };
    expect(maxHp(c, reg)).toBe(10 + 10 + conMod * 2); // tutti i dadi al massimo
  });

  it('103: attunementLimitReached al limite 3 (salvo house-rule)', () => {
    let c = makeFighter(reg);
    const item = (n: number) => ({ id: `i${n}`, name: `Oggetto ${n}`, kind: 'treasure' as const, quantity: 1, weight: 0, equipped: false, magic: true, attuned: true });
    c = { ...c, inventory: [item(1), item(2), item(3)] };
    expect(attunementLimitReached(c)).toBe(true);
    c = { ...c, houseRules: { ...c.houseRules, bypassAttunementLimit: true } };
    expect(attunementLimitReached(c)).toBe(false);
  });

  it('106: applyDamageToChar con resistenza dimezza, vulnerabilità raddoppia, immunità azzera', () => {
    let c = makeFighter(reg);
    c = { ...c, hp: { current: 30, temp: 0 }, damageResistances: ['fuoco'], damageVulnerabilities: ['taglio'], damageImmunities: ['veleno'] };
    expect(applyDamageToChar(c, 10, 'fuoco').applied).toBe(5);
    expect(applyDamageToChar(c, 10, 'taglio').applied).toBe(20);
    expect(applyDamageToChar(c, 10, 'veleno').applied).toBe(0);
    const after = applyDamageToChar(c, 10, 'fuoco');
    expect(after.character.hp.current).toBe(25);
    expect(isConditionImmune({ ...c, conditionImmunities: ['avvelenato'] }, 'Avvelenato')).toBe(true);
    expect(isConditionImmune(c, 'prono')).toBe(false);
  });
});
