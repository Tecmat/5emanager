import { describe, expect, it } from 'vitest';
import {
  applyCampaignAction,
  clearFog,
  createRegistry,
  DEFAULT_HOUSE_RULES,
  DEFAULT_STATS,
  duplicateCharacter,
  fogAt,
  migrateCampaign,
  setFogRect,
  setLight,
  type Campaign,
  type Character,
  type CombatState,
} from '../src/index.js';

function combat(): CombatState {
  return {
    combatants: [{ id: 't1', name: 'A', hp: 10, maxHp: 10, initiative: 10, conditions: [], conditionRounds: {}, isPlayer: false, ac: 10, speed: 30, movement: 30, attacks: [], actionUsed: false, bonusUsed: false, reactionUsed: false }],
    round: 1,
    turnIndex: 0,
    log: [],
    map: { cols: 16, rows: 12, tokens: { t1: { x: 2, y: 2 } } },
  } as CombatState;
}

function char(): Character {
  return { id: 'c1', name: 'Eroe', journal: [{ at: '2026-01-01T00:00:00.000Z', text: 'nota', kind: 'note' }], updatedAt: '2026-01-01T00:00:00.000Z' } as unknown as Character;
}

describe('fog of war + luci sulla mappa (core)', () => {
  it('setFogRect copre il rettangolo (clampato) e fogAt legge; on=false scopre', () => {
    let c = combat();
    c = setFogRect(c, 1, 1, 3, 2, true);
    expect(fogAt(c, 1, 1)).toBe(true);
    expect(fogAt(c, 3, 2)).toBe(true);
    expect(fogAt(c, 4, 2)).toBe(false);
    expect(Object.keys(c.map!.fog!)).toHaveLength(6); // 3x2
    // clamp oltre i bordi
    c = setFogRect(c, -5, -5, 99, 99, true);
    expect(Object.keys(c.map!.fog!)).toHaveLength(16 * 12);
    c = setFogRect(c, 0, 0, 1, 1, false);
    expect(fogAt(c, 0, 0)).toBe(false);
    expect(fogAt(c, 5, 5)).toBe(true);
  });

  it('clearFog azzera tutta la nebbia', () => {
    let c = setFogRect(combat(), 0, 0, 15, 11, true);
    c = clearFog(c);
    expect(c.map!.fog).toEqual({});
    expect(fogAt(c, 5, 5)).toBe(false);
  });

  it('setLight: imposta, clampa 1..20, 0 rimuove', () => {
    let c = combat();
    c = setLight(c, 't1', 4);
    expect(c.map!.lights).toEqual({ t1: 4 });
    c = setLight(c, 't1', 99);
    expect(c.map!.lights!.t1).toBe(20);
    c = setLight(c, 't1', 0);
    expect(c.map!.lights).toEqual({});
  });
});

describe('azioni campagna: fog/luci/pin (permessi master) + duplica scheda', () => {
  const reg = createRegistry();
  const camp = (): Campaign => ({
    id: 'c1', name: 'Test', passwordHash: 'x',
    houseRules: { ...DEFAULT_HOUSE_RULES }, custom: {},
    players: [
      { id: 'm', name: 'Master', role: 'master' },
      { id: 'p1', name: 'Eroe', role: 'player' },
    ],
    characters: {}, combat: combat(), groupInventory: [],
    groupCurrency: { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 },
    notes: '', chat: [{ id: 'msg1', fromId: 'p1', from: 'Eroe', text: 'ciao', at: '2026-01-01T00:00:00.000Z' }],
    stats: { ...DEFAULT_STATS },
    createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z',
  });

  it('fog/luci solo master e solo in combattimento; pin solo master', () => {
    const [, e1] = applyCampaignAction(camp(), 'p1', reg, { kind: 'setFogRect', x0: 0, y0: 0, x1: 2, y1: 2, on: true });
    expect(e1).toBeTruthy();
    const [, e2] = applyCampaignAction(camp(), 'p1', reg, { kind: 'setLight', tokenId: 't1', cells: 3 });
    expect(e2).toBeTruthy();
    const [, e3] = applyCampaignAction(camp(), 'p1', reg, { kind: 'pinChat', id: 'msg1', on: true });
    expect(e3).toBeTruthy();
    const [c1] = applyCampaignAction(camp(), 'm', reg, { kind: 'setFogRect', x0: 0, y0: 0, x1: 2, y1: 2, on: true });
    expect(Object.keys(c1.combat!.map!.fog ?? {})).toHaveLength(9);
    const [c2] = applyCampaignAction(c1, 'm', reg, { kind: 'setLight', tokenId: 't1', cells: 3 });
    expect(c2.combat!.map!.lights).toEqual({ t1: 3 });
    const [c3] = applyCampaignAction(c2, 'm', reg, { kind: 'pinChat', id: 'msg1', on: true });
    expect(c3.pinned).toEqual(['msg1']);
    const [c4] = applyCampaignAction(c3, 'm', reg, { kind: 'pinChat', id: 'msg1', on: false });
    expect(c4.pinned).toEqual([]);
    // setLight su token inesistente
    const [, e4] = applyCampaignAction(camp(), 'm', reg, { kind: 'setLight', tokenId: 'nope', cells: 3 });
    expect(e4).toBeTruthy();
    // eventi registrados con timestamp
    expect(c4.events!.some((e) => e.kind === 'map')).toBe(true);
    expect(c4.events!.every((e) => /^\d{4}-\d{2}-\d{2}T/.test(e.at))).toBe(true);
  });

  it('duplicateCharacter: nuovo id, nome (copia), copia profonda indipendente', () => {
    const a = char();
    const b = duplicateCharacter(a);
    expect(b.id).not.toBe(a.id);
    expect(b.name).toBe('Eroe (copia)');
    expect(b.journal).toEqual(a.journal);
    b.journal!.push({ at: '2026-02-02T00:00:00.000Z', text: 'altra', kind: 'note' });
    expect(a.journal).toHaveLength(1); // la copia è profonda
  });

  it('migrateCampaign riempie pinned', () => {
    const m = migrateCampaign({ id: 'x', name: 'n', passwordHash: '' } as unknown as Campaign);
    expect(m.pinned).toEqual([]);
  });
});
