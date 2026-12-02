import { describe, expect, it } from 'vitest';
import { fuzzyFilter, fuzzyScore } from '../src/fuzzy.js';

describe('fuzzy (backlog 200 #171)', () => {
  it('sottostringa: prima occorrenza vince; sparso senza sottostringa ha score proprio', () => {
    expect(fuzzyScore('scheda', 'Crea scheda')).toBeGreaterThan(fuzzyScore('scheda', 'Vai a: Scheda'));
    expect(fuzzyScore('vsd', 'Vai a Scheda')).toBeGreaterThan(0); // match sparso s-p-a... no: v-s-d
    const out = fuzzyFilter(['Crea scheda', 'Vai a Scheda', 'Tira dado'], 'scheda', (x) => x);
    expect(out[0]).toBe('Crea scheda');
    expect(out).toHaveLength(2);
  });
  it('nessun match -> 0', () => {
    expect(fuzzyScore('xyz', 'Vai a Scheda')).toBe(0);
  });
});
