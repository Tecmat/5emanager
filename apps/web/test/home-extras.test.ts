// @vitest-environment jsdom
/** Ordinamento delle schede in Home: default per data, per nome, per livello, pin in cima */
import { describe, expect, it } from 'vitest';
import type { Character } from '@dnd5e/core';
import { loadHomeSort, saveHomeSort, sortSheets, HOME_SORT_KEY } from '../src/homeSort.js';

function mk(id: string, name: string, level: number, updatedAt: string): Character {
  return {
    id,
    name,
    updatedAt,
    classLevels: [{ classId: 'fighter', level, hitDiceRolled: [8] }],
  } as unknown as Character;
}

const a = mk('a', 'Zorro', 3, '2026-01-01T00:00:00Z');
const b = mk('b', 'Anna', 9, '2026-03-01T00:00:00Z');
const c = mk('c', 'Brynn', 5, '2026-02-01T00:00:00Z');

describe('sortSheets (Home)', () => {
  it('default: ultime modificate prima', () => {
    expect(sortSheets([a, b, c], 'updated', []).map((s) => s.id)).toEqual(['b', 'c', 'a']);
  });
  it('per nome A-Z', () => {
    expect(sortSheets([a, b, c], 'name', []).map((s) => s.id)).toEqual(['b', 'c', 'a']);
    expect(sortSheets([a, c, b], 'name', []).map((s) => s.id)).toEqual(['b', 'c', 'a']);
  });
  it('per livello alto-basso (a pari livello, più recente prima)', () => {
    expect(sortSheets([a, b, c], 'level', []).map((s) => s.id)).toEqual(['b', 'c', 'a']);
  });
  it('le pin vanno sempre in cima, poi il criterio scelto', () => {
    expect(sortSheets([a, b, c], 'updated', ['a']).map((s) => s.id)).toEqual(['a', 'b', 'c']);
    expect(sortSheets([a, b, c], 'name', ['c']).map((s) => s.id)).toEqual(['c', 'b', 'a']);
  });
  it('non muta l\'array originale', () => {
    const orig = [a, b, c];
    sortSheets(orig, 'name', []);
    expect(orig.map((s) => s.id)).toEqual(['a', 'b', 'c']);
  });
});

describe('loadHomeSort/saveHomeSort', () => {
  it('default "updated", persiste e rilegge; valori corrotti -> default', () => {
    localStorage.removeItem(HOME_SORT_KEY);
    expect(loadHomeSort()).toBe('updated');
    saveHomeSort('level');
    expect(loadHomeSort()).toBe('level');
    localStorage.setItem(HOME_SORT_KEY, 'bogus');
    expect(loadHomeSort()).toBe('updated');
  });
});
