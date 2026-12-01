import { describe, expect, it } from 'vitest';
import {
  createCharacter,
  damage,
  isDead,
  longRest,
  maxHp,
  recordDeathSave,
  resetDeathSaves,
  stabilize,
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

describe('tiri della morte: stabilizza / reset / riposo lungo', () => {
  const reg = createSrdRegistry();

  it('3 successi risvegliano a 1 PF e azzerano i conteggi', () => {
    let c = damage(makeFighter(reg), 999); // a 0 PF
    expect(c.hp.current).toBe(0);
    c = recordDeathSave(c, true);
    c = recordDeathSave(c, true);
    expect(c.hp.current).toBe(0);
    c = recordDeathSave(c, true);
    expect(c.deathSaves.successes).toBe(3);
    expect(c.hp.current).toBe(1);
    expect(isDead(c)).toBe(false);
  });

  it('3 fallimenti = morto (isDead)', () => {
    let c = damage(makeFighter(reg), 999);
    c = recordDeathSave(c, false);
    c = recordDeathSave(c, false);
    expect(isDead(c)).toBe(false);
    c = recordDeathSave(c, false);
    expect(c.deathSaves.failures).toBe(3);
    expect(isDead(c)).toBe(true);
  });

  it('stabilize() azzera i tiri della morte ma resta a 0 PF (e scrive nel diario)', () => {
    let c = damage(makeFighter(reg), 999);
    c = recordDeathSave(c, true);
    c = recordDeathSave(c, false);
    c = stabilize(c);
    expect(c.deathSaves).toEqual({ successes: 0, failures: 0 });
    expect(c.hp.current).toBe(0);
    expect(isDead(c)).toBe(false);
    expect(c.journal.at(-1)?.text).toContain('Stabilizzato');
  });

  it('stabilize() è no-op se i tiri sono già azzerati', () => {
    const c = makeFighter(reg);
    expect(stabilize(c)).toBe(c);
    expect(resetDeathSaves(c)).toBe(c);
  });

  it('resetDeathSaves() azzera i conteggi senza toccare i PF', () => {
    let c = damage(makeFighter(reg), 999);
    c = recordDeathSave(c, false);
    c = resetDeathSaves(c);
    expect(c.deathSaves).toEqual({ successes: 0, failures: 0 });
    expect(c.hp.current).toBe(0);
  });

  it('il riposo lungo stabilizza (azzera i tiri della morte)', () => {
    let c = damage(makeFighter(reg), 999);
    c = recordDeathSave(c, false);
    c = recordDeathSave(c, false);
    c = longRest(c, reg);
    expect(c.deathSaves).toEqual({ successes: 0, failures: 0 });
    expect(c.hp.current).toBe(maxHp(c, reg));
  });
});
