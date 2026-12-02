import { describe, expect, it } from 'vitest';
import {
  applyDamageToChar,
  createCharacter,
  proficiencyBonus,
  proficiencyBonusFor,
  resolveAttack,
  simulateTo20,
  type Character,
  type Combatant,
  type Registry,
} from '../src/index.js';
import { createSrdRegistry } from '@dnd5e/data-srd';

function makeFighter(reg: Registry): Character {
  const res = createCharacter({
    name: 'Aldric', raceId: 'human', subraceId: 'human-standard', classId: 'fighter',
    abilityScores: { str: 16, dex: 14, con: 15, int: 10, wis: 12, cha: 8 },
    skillChoices: ['athletics', 'perception'],
  }, reg);
  if (!res.character) throw new Error(res.errors.join(', '));
  return res.character;
}

describe('Backlog 200 — Lotto 10 (house-rules & qualità)', () => {
  const reg = createSrdRegistry();

  it('195: bonus competenza epico = 2 + metà livello', () => {
    let c = makeFighter(reg);
    c = { ...c, classLevels: [{ classId: 'fighter', level: 8, hitDiceRolled: [10] }], houseRules: { ...c.houseRules, epicProficiency: false } };
    expect(proficiencyBonusFor(c)).toBe(proficiencyBonus(8)); // 4
    c = { ...c, houseRules: { ...c.houseRules, epicProficiency: true } };
    expect(proficiencyBonusFor(c)).toBe(2 + 4); // 6
  });

  it('192: crítico con danno massimo (house-rule)', () => {
    const attacker: Combatant = { id: 'a', name: 'A', hp: 10, maxHp: 10, initiative: 20, conditions: [], conditionRounds: {}, isPlayer: true, ac: 10, speed: 30, movement: 30, attacks: [{ name: 'Spada', dice: '1d8+3', bonus: 5 }], actionUsed: false, bonusUsed: false, reactionUsed: false };
    const target: Combatant = { ...attacker, id: 't', name: 'T', ac: 5 };
    // 20 naturale forzato non deterministico: itera finché non esce 20
    let critMax: number | null = null;
    let critNormal: number | null = null;
    for (let i = 0; i < 500 && (critMax === null || critNormal === null); i++) {
      const r1 = resolveAttack(attacker, target, attacker.attacks[0], 'none', [], { critMaxDamage: true });
      if (r1.crit && critMax === null) critMax = r1.damage;
      const r2 = resolveAttack(attacker, target, attacker.attacks[0]);
      if (r2.crit && critNormal === null) critNormal = r2.damage;
    }
    expect(critMax).not.toBeNull();
    expect(critMax).toBe(8 + 3); // 1d8 massimo + 3
    expect(critNormal).toBeGreaterThanOrEqual(2 + 3); // 1d8x2 + 3 minimo
  });

  it('196: armatura come DR (CA-10) riduce il danno', () => {
    let c = makeFighter(reg);
    c = { ...c, hp: { current: 30, temp: 0 } };
    // CA base senza armatura = 10 + des(2) = 12 → DR 2 con la house-rule
    c = { ...c, houseRules: { ...c.houseRules, armorAsDr: true } };
    expect(applyDamageToChar(c, 10, undefined, reg).applied).toBe(8);
    c = { ...c, houseRules: { ...c.houseRules, armorAsDr: false } };
    expect(applyDamageToChar(c, 10, undefined, reg).applied).toBe(10);
  });

  it('198: simulazione PG fino al 20 senza errori', () => {
    const c = makeFighter(reg);
    const sim = simulateTo20(c, reg);
    expect(sim.errors).toEqual([]);
    expect(sim.character.classLevels.reduce((a, b) => a + b.level, 0)).toBe(20);
  });
});
