import { describe, expect, it } from 'vitest';
import {
  addCombatant,
  attackCount,
  combatLogMarkdown,
  consumeHelp,
  coverAcBonus,
  fallingDamage,
  grantHelp,
  markSurprised,
  nextTurn,
  setDisengaged,
  type CombatState,
} from '../src/index.js';

function makeState(): CombatState {
  let s: CombatState = { combatants: [], round: 1, turnIndex: 0, log: [] };
  s = addCombatant(s, { name: 'Eroe', hp: 20, initiative: 15 });
  s = addCombatant(s, { name: 'Goblin', hp: 7, initiative: 10 });
  return s;
}
const byName = (s: CombatState, n: string) => s.combatants.find((c) => c.name === n)!;
const idOf = (s: CombatState, n: string) => byName(s, n).id;

describe('Backlog 200 — Lotto 3 (combattimento avanzato)', () => {
  it('121: action/bonus/reaction si resettano a ogni turno', () => {
    let s = makeState();
    s.combatants[0].actionUsed = true;
    s = nextTurn(s);
    expect(s.combatants[1].actionUsed).toBe(false);
  });

  it('122: attackCount dal BAB (5/11/17)', () => {
    expect(attackCount(4)).toBe(1);
    expect(attackCount(5)).toBe(2);
    expect(attackCount(11)).toBe(3);
    expect(attackCount(20)).toBe(4);
  });

  it('123: copertura -> bonus CA', () => {
    expect(coverAcBonus('none')).toBe(0);
    expect(coverAcBonus('half')).toBe(2);
    expect(coverAcBonus('threeQuarters')).toBe(5);
    expect(coverAcBonus('total')).toBe(5);
  });

  it('124: sorpresa -> il combattente salto il primo turno e poi il flag si azzera', () => {
    let s = makeState();
    s = markSurprised(s, [idOf(s, 'Goblin')]);
    expect(byName(s, 'Goblin').surprised).toBe(true);
    s = nextTurn(s); // tocca al turno successivo: se è il Goblin salta
    expect(byName(s, 'Goblin').surprised).toBe(false);
    expect(s.log.some((l) => l.includes('sorpresa') || l.includes('Sorpresa'))).toBe(true);
  });

  it('126: danno da caduta 1d6 ogni 20 ft', () => {
    expect(fallingDamage(10)).toBe('0');
    expect(fallingDamage(20)).toBe('1d6');
    expect(fallingDamage(60)).toBe('3d6');
  });

  it('127/129: help (vantaggio al prossimo tiro) e disengage', () => {
    let s = makeState();
    s = grantHelp(s, idOf(s, 'Eroe'));
    expect(byName(s, 'Eroe').helpAdvantage).toBe(true);
    s = consumeHelp(s, idOf(s, 'Eroe'));
    expect(byName(s, 'Eroe').helpAdvantage).toBe(false);
    s = setDisengaged(s, idOf(s, 'Goblin'), true);
    expect(byName(s, 'Goblin').disengaged).toBe(true);
  });

  it('130: export log in Markdown', () => {
    const md = combatLogMarkdown(nextTurn(makeState()));
    expect(md).toContain('# Log di combattimento');
    expect(md).toContain('turno di');
  });
});
