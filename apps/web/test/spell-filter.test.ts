// @vitest-environment jsdom
/** filterSpells: ricerca nome/descrizione + filtri livello/scuola/classe/preferiti + ordinamento */
import { describe, expect, it } from 'vitest';
import type { SpellDef } from '@dnd5e/core';
import { filterSpells, SCHOOLS } from '../src/spellFilter.js';

function mk(id: string, name: string, level: number, school: SpellDef['school'], classes: string[], description = ''): SpellDef {
  return { id, name, level, school, classes, description } as unknown as SpellDef;
}

const fireball = mk('fireball', 'Palla di Fuoco', 3, 'evocation', ['wizard', 'sorcerer'], 'Una palla di fuoco esplode.');
const shield = mk('shield', 'Scudo', 1, 'abjuration', ['wizard'], 'Barriera di forza.');
const fireBolt = mk('fire-bolt', 'Dardo Infuocato', 0, 'evocation', ['wizard', 'sorcerer', 'druid'], 'dardo infuocato a distanza');
const heal = mk('heal-word', 'Parola di Cura', 1, 'evocation', ['cleric'], 'rimarginare ferite');

const all = [fireball, shield, fireBolt, heal];
const none = { q: '', level: '' as const, school: '' as const, classId: '', favOnly: false, favs: [] };

describe('filterSpells', () => {
  it('ordina per livello poi nome', () => {
    expect(filterSpells(all, none).map((s) => s.id)).toEqual(['fire-bolt', 'heal-word', 'shield', 'fireball']);
  });
  it('ricerca per nome', () => {
    expect(filterSpells(all, { ...none, q: 'fuoco' }).map((s) => s.id)).toEqual(['fireball']);
    expect(filterSpells(all, { ...none, q: 'dardo' }).map((s) => s.id)).toEqual(['fire-bolt']);
  });
  it('ricerca anche nella descrizione', () => {
    expect(filterSpells(all, { ...none, q: 'ferite' }).map((s) => s.id)).toEqual(['heal-word']);
    expect(filterSpells(all, { ...none, q: 'barriera' }).map((s) => s.id)).toEqual(['shield']);
  });
  it('filtro livello (0 = trucchetti)', () => {
    expect(filterSpells(all, { ...none, level: 0 }).map((s) => s.id)).toEqual(['fire-bolt']);
    expect(filterSpells(all, { ...none, level: 3 }).map((s) => s.id)).toEqual(['fireball']);
  });
  it('filtro scuola', () => {
    expect(filterSpells(all, { ...none, school: 'evocation' }).map((s) => s.id)).toEqual(['fire-bolt', 'heal-word', 'fireball']);
    expect(filterSpells(all, { ...none, school: 'abjuration' }).map((s) => s.id)).toEqual(['shield']);
  });
  it('filtro classe (solo incantesimi di quella classe)', () => {
    expect(filterSpells(all, { ...none, classId: 'cleric' }).map((s) => s.id)).toEqual(['heal-word']);
    expect(filterSpells(all, { ...none, classId: 'wizard' }).length).toBe(3);
  });
  it('filtro preferiti + combinato con ricerca', () => {
    const favs = ['shield', 'fireball'];
    expect(filterSpells(all, { ...none, favOnly: true, favs }).map((s) => s.id)).toEqual(['shield', 'fireball']);
    expect(filterSpells(all, { ...none, q: 'fuoco', favOnly: true, favs }).map((s) => s.id)).toEqual(['fireball']);
  });
  it('SCHOOLS ha le 8 scuole', () => {
    expect(SCHOOLS.length).toBe(8);
    expect(SCHOOLS).toContain('evocation');
  });
});
