import { describe, expect, it } from 'vitest';
import { addXp, damage, heal, logJournal, type Character } from '../src/index.js';

function char(): Character {
  return {
    id: 'c1',
    name: 'Eroe',
    level: 1,
    xp: 0,
    hp: { current: 10, temp: 0 },
    deathSaves: { successes: 0, failures: 0 },
    conditions: [],
    journal: [],
    favoriteSpells: [],
    exhaustion: 0,
    spellsPreparedByClass: {},
    notes: '',
    updatedAt: '2026-01-01T00:00:00.000Z',
  } as unknown as Character;
}

describe('diario tipizzato (kind delle voci)', () => {
  it('logJournal: kind di default other, timestamp ISO, cap a 200 voci', () => {
    let c = char();
    for (let i = 0; i < 205; i++) c = logJournal(c, `voce ${i}`, 'note');
    expect(c.journal).toHaveLength(200);
    expect(c.journal[0].text).toBe('voce 5'); // le più vecchie scartate
    expect(c.journal.at(-1)!.kind).toBe('note');
    expect(c.journal.at(-1)!.at).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    const d = logJournal(char(), 'senza kind');
    expect(d.journal[0].kind).toBe('other');
  });

  it('le voci automatiche prendono il kind giusto: XP=reward, danni/cure=combat', () => {
    const c1 = addXp(char(), 300);
    expect(c1.journal.at(-1)!.kind).toBe('reward');
    expect(c1.journal.at(-1)!.text).toContain('+300 XP');
    const c2 = damage(c1, 4);
    expect(c2.journal.at(-1)!.kind).toBe('combat');
    expect(c2.journal.at(-1)!.text).toContain('4 danni');
    const c3 = heal(c2, 3, 10);
    expect(c3.journal.at(-1)!.kind).toBe('combat');
  });

  it('le vecchie schede senza kind restano valide (kind undefined -> trattata come other)', () => {
    const old = { ...char(), journal: [{ at: '2026-01-01T00:00:00.000Z', text: 'vecchia nota' }] };
    const next = logJournal(old, 'nuova', 'session');
    expect(next.journal).toHaveLength(2);
    expect(next.journal[0].kind).toBeUndefined();
    expect(next.journal[1].kind).toBe('session');
  });
});
