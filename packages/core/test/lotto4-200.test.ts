import { describe, expect, it } from 'vitest';
import {
  addCombatant,
  addPingColored,
  clearFog,
  ensureMap,
  fogAt,
  measurePath,
  setFogRect,
  setAura,
  setGridShape,
  setMapBgScale,
  setMapView,
  setTokenSize,
  type CombatState,
} from '../src/index.js';

function makeState(): CombatState {
  let s: CombatState = { combatants: [], round: 1, turnIndex: 0, log: [] };
  s = ensureMap(addCombatant(s, { name: 'Eroe', hp: 20, initiative: 15 }));
  return s;
}

describe('Backlog 200 — Lotto 4 (mappa & master)', () => {
  it('132: fog of war (setFogRect/fogAt/clearFog)', () => {
    let s = setFogRect(makeState(), 0, 0, 2, 2, true);
    expect(fogAt(s, 1, 1)).toBe(true);
    expect(fogAt(s, 5, 5)).toBe(false);
    s = clearFog(s);
    expect(fogAt(s, 1, 1)).toBe(false);
  });

  it('133: misura multi-tratto somma i segmenti (Chebyshev)', () => {
    expect(measurePath([[0, 0], [3, 0]])).toEqual({ cells: 3, ft: 15 });
    expect(measurePath([[0, 0], [3, 0], [3, 4]])).toEqual({ cells: 7, ft: 35 });
  });

  it('134: taglia token 1-4 celle', () => {
    let s = makeState();
    const id = 'Eroe';
    s = setTokenSize(s, id, 3);
    expect(s.map!.tokens[id].size).toBe(3);
    s = setTokenSize(s, id, 99);
    expect(s.map!.tokens[id].size).toBe(4);
  });

  it('136: aura in celle attorno al token', () => {
    let s = setAura(makeState(), 'Eroe', 2);
    expect(s.map!.auras?.['Eroe']).toBe(2);
    s = setAura(s, 'Eroe', 0);
    expect(s.map!.auras?.['Eroe']).toBeUndefined();
  });

  it('137: ping colorato', () => {
    const s = addPingColored(makeState(), 1, 2, 'Eroe', '#ff0000');
    expect(s.map!.pings![0].color).toBe('#ff0000');
  });

  it('138/139/140: griglia hex, scala sfondo, preset vista', () => {
    let s = setGridShape(makeState(), 'hex');
    expect(s.map!.gridShape).toBe('hex');
    s = setMapBgScale(s, 0.5);
    expect(s.map!.bgScaleFtPerPx).toBe(0.5);
    s = setMapView(s, { zoom: 2, cx: 5, cy: 5 });
    expect(s.mapView).toEqual({ zoom: 2, cx: 5, cy: 5 });
  });
});
