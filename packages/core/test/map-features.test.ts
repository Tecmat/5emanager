import { describe, expect, it } from 'vitest';
import {
  addPing,
  addStroke,
  applyCampaignAction,
  clearStrokes,
  createRegistry,
  DEFAULT_HOUSE_RULES,
  DEFAULT_STATS,
  ensureMap,
  reorderCombatants,
  setMapBg,
  setMapGrid,
  setTokenHidden,
  startCombat,
  type Campaign,
  type CombatState,
} from '../src/index.js';
import { createSrdRegistry } from '@dnd5e/data-srd';

function mkCombat(): CombatState {
  return {
    combatants: [
      { id: 'a', name: 'A', hp: 10, maxHp: 10, initiative: 18, conditions: [], conditionRounds: {}, isPlayer: true, ac: 12, speed: 30, movement: 30, attacks: [], actionUsed: false, bonusUsed: false, reactionUsed: false },
      { id: 'b', name: 'B', hp: 8, maxHp: 8, initiative: 12, conditions: [], conditionRounds: {}, isPlayer: false, ac: 14, speed: 30, movement: 30, attacks: [], actionUsed: false, bonusUsed: false, reactionUsed: false },
      { id: 'c', name: 'C', hp: 6, maxHp: 6, initiative: 9, conditions: [], conditionRounds: {}, isPlayer: false, ac: 10, speed: 30, movement: 30, attacks: [], actionUsed: false, bonusUsed: false, reactionUsed: false },
    ],
    round: 1,
    turnIndex: 0,
    log: [],
  };
}

describe('mappa: sfondo, griglia, token nascosti, penna, ping, riordino', () => {
  it('setMapBg imposta/rimuove lo sfondo', () => {
    let c = ensureMap(mkCombat());
    c = setMapBg(c, 'https://x/map.png');
    expect(c.map!.bgUrl).toBe('https://x/map.png');
    c = setMapBg(c, null);
    expect(c.map!.bgUrl).toBeUndefined();
  });

  it('setMapGrid: passo ft (0 = off) e colore', () => {
    let c = setMapGrid(ensureMap(mkCombat()), 10, '#ff0000');
    expect(c.map!.gridFt).toBe(10);
    expect(c.map!.gridColor).toBe('#ff0000');
    c = setMapGrid(c, 0);
    expect(c.map!.gridFt).toBe(0);
    expect(c.map!.gridColor).toBe('#ff0000'); // il colore resta
  });

  it('setTokenHidden nasconde/mostra un token', () => {
    let c = setTokenHidden(ensureMap(mkCombat()), 'b', true);
    expect(c.map!.hidden).toEqual({ b: true });
    c = setTokenHidden(c, 'b', false);
    expect(c.map!.hidden).toEqual({});
  });

  it('addStroke aggiunge tratti (cap 100) e clearStrokes li azzera', () => {
    let c = ensureMap(mkCombat());
    for (let i = 0; i < 105; i++) c = addStroke(c, `0,0;${i},${i}`, '#fff', 'm');
    expect(c.map!.strokes!.length).toBe(100);
    c = clearStrokes(c);
    expect(c.map!.strokes).toEqual([]);
  });

  it('addPing aggiunge ping (cap 20) con coordinate clampate dalla campagna', () => {
    let c = ensureMap(mkCombat());
    for (let i = 0; i < 25; i++) c = addPing(c, i, i, 'm');
    expect(c.map!.pings!.length).toBe(20);
    expect(c.map!.pings![0].x).toBe(5);
  });

  it('reorderCombatants sposta un combattente e ignora indici invalidi', () => {
    const c = mkCombat();
    const r = reorderCombatants(c, 0, 2);
    expect(r.combatants.map((x) => x.id)).toEqual(['b', 'c', 'a']);
    expect(reorderCombatants(c, 0, 0)).toBe(c);
    expect(reorderCombatants(c, 5, 0).combatants.map((x) => x.id)).toEqual(['a', 'b', 'c']);
    expect(c.combatants[0].id).toBe('a'); // immutabile
  });
});

describe('azioni campagna mappa + note private master', () => {
  const reg = createRegistry();
  const camp = (): Campaign => ({
    id: 'c1', name: 'Test', passwordHash: 'x',
    houseRules: { ...DEFAULT_HOUSE_RULES }, custom: {},
    players: [
      { id: 'm', name: 'Master', role: 'master' },
      { id: 'p1', name: 'Eroe', role: 'player' },
    ],
    characters: {},
    combat: mkCombat(),
    groupInventory: [],
    groupCurrency: { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 },
    notes: '', chat: [],
    stats: { ...DEFAULT_STATS },
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  });

  it('setMapGrid/setMapBg/drawStroke/reorderCombat: solo master,itzt combattimento', () => {
    const [ok1, err1] = applyCampaignAction(camp(), 'm', reg, { kind: 'setMapGrid', gridFt: 10, color: '#fff' });
    expect(err1).toBeUndefined();
    expect(ok1.combat!.map!.gridFt).toBe(10);
    const [, errP] = applyCampaignAction(camp(), 'p1', reg, { kind: 'setMapGrid', gridFt: 10 });
    expect(errP).toMatch(/Solo il master/);
    const [ok2] = applyCampaignAction(camp(), 'm', reg, { kind: 'setMapBg', url: 'u' });
    expect(ok2.combat!.map!.bgUrl).toBe('u');
    const [ok3] = applyCampaignAction(camp(), 'm', reg, { kind: 'drawStroke', points: '0,0;1,1', color: '#f00' });
    expect(ok3.combat!.map!.strokes!.length).toBe(1);
    const [ok4] = applyCampaignAction(camp(), 'm', reg, { kind: 'reorderCombat', from: 0, to: 1 });
    expect(ok4.combat!.combatants.map((x) => x.id)).toEqual(['b', 'a', 'c']);
  });

  it('pingMap: tutti possono pingare, coordinate clampate alla griglia', () => {
    const [ok, err] = applyCampaignAction(camp(), 'p1', reg, { kind: 'pingMap', x: 999, y: -5 });
    expect(err).toBeUndefined();
    const m = ok.combat!.map!;
    expect(m.pings![0].x).toBe(m.cols - 1);
    expect(m.pings![0].y).toBe(0);
    expect((ok.events ?? []).some((e) => e.text.includes('ping'))).toBe(false); // i ping non intasano il log
  });

  it('setMasterNotes: solo master; evento non loggato', () => {
    const [ok, err] = applyCampaignAction(camp(), 'm', reg, { kind: 'setMasterNotes', text: 'segreto' });
    expect(err).toBeUndefined();
    expect(ok.masterNotes).toBe('segreto');
    expect(ok.events ?? []).toHaveLength(0);
    const [, errP] = applyCampaignAction(camp(), 'p1', reg, { kind: 'setMasterNotes', text: 'x' });
    expect(errP).toMatch(/Solo il master/);
  });
});
