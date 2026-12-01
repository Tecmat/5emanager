import { describe, expect, it } from 'vitest';
import { adjustSpellSlot, computeSpellSlots, createCharacter, type Character, type Registry } from '../src/index.js';
import { createSrdRegistry } from '@dnd5e/data-srd';

function makeWizard(reg: Registry): Character {
  const res = createCharacter({
    name: 'Elara',
    raceId: 'elf',
    subraceId: 'high-elf',
    classId: 'wizard',
    abilityScores: { str: 8, dex: 14, con: 13, int: 16, wis: 12, cha: 10 },
    skillChoices: ['arcana', 'investigation'],
  }, reg);
  if (!res.character) throw new Error(res.errors.join(', '));
  return res.character;
}

describe('adjustSpellSlot (slot +/- rapidi)', () => {
  const reg = createSrdRegistry();

  it('spende e recupera uno slot con clamp 0..total', () => {
    let c = makeWizard(reg); // liv 1 -> 2 slot di 1°
    expect(c.spellSlots[1]).toEqual({ total: 2, used: 0 });
    c = adjustSpellSlot(c, 1, +1);
    expect(c.spellSlots[1].used).toBe(1);
    c = adjustSpellSlot(c, 1, +1);
    expect(c.spellSlots[1].used).toBe(2);
    // non va oltre il totale
    const full = adjustSpellSlot(c, 1, +1);
    expect(full).toBe(c);
    expect(c.spellSlots[1].used).toBe(2);
    // recupera
    c = adjustSpellSlot(c, 1, -1);
    expect(c.spellSlots[1].used).toBe(1);
    c = adjustSpellSlot(c, 1, -1);
    expect(c.spellSlots[1].used).toBe(0);
    // non va sotto zero
    const empty = adjustSpellSlot(c, 1, -1);
    expect(empty).toBe(c);
    expect(c.spellSlots[1].used).toBe(0);
  });

  it('no-op su livello senza slot o delta 0, e non muta lo stato originale', () => {
    const c = makeWizard(reg);
    expect(adjustSpellSlot(c, 9, +1)).toBe(c); // liv 1: niente slot 9°
    expect(adjustSpellSlot(c, 1, 0)).toBe(c);
    expect(c.spellSlots[1].used).toBe(0); // immutabile
  });

  it('computeSpellSlots resta coerente dopo adjust', () => {
    let c = makeWizard(reg);
    c = adjustSpellSlot(c, 1, +1);
    const recomputed = computeSpellSlots(c, reg);
    expect(recomputed[1].total).toBe(c.spellSlots[1].total);
  });
});
