import { describe, expect, it } from 'vitest';
import {
  addItem,
  applyCampaignAction,
  createRegistry,
  DEFAULT_HOUSE_RULES,
  DEFAULT_STATS,
  removeItem,
  useItem,
  type Campaign,
  type Character,
} from '../src/index.js';

function mkChar(): Character {
  return {
    id: 'c1',
    name: 'Test',
    inventory: [],
    hp: { current: 10, temp: 0 },
    journal: [],
  } as unknown as Character;
}

describe('useItem (usa consumabile con effetto)', () => {
  it('spende 1 carica e applica la cura (diario + PF)', () => {
    let c = mkChar();
    c = { ...c, hp: { current: 5, temp: 0 } };
    c = addItem(c, { name: 'Pozione', kind: 'consumable', quantity: 1, weight: 0.5, equipped: false, magic: false, attuned: false, charges: { current: 2, max: 2 }, useEffect: { type: 'heal', amount: 5 } }).character;
    const r = useItem(c, c.inventory[0].id);
    expect(r.error).toBeUndefined();
    expect(r.character.inventory[0].charges?.current).toBe(1);
    expect(r.character.hp.current).toBe(10); // 5 + 5
    expect(r.character.journal.at(-1)?.text).toContain('Pozione');
  });

  it('con dado: il valore tirato entra nel totale (journal lo registra)', () => {
    let c = mkChar();
    c = addItem(c, { name: 'Pozione', kind: 'consumable', quantity: 1, weight: 0.5, equipped: false, magic: false, attuned: false, useEffect: { type: 'heal', dice: '1d4', amount: 1 } }).character;
    const r = useItem(c, c.inventory[0].id);
    expect(r.error).toBeUndefined();
    expect(r.character.journal.at(-1)?.text).toMatch(/1d4=\d/);
  });

  it('senza cariche: decrementa la quantità e a 1 la rimuove', () => {
    let c = mkChar();
    c = addItem(c, { name: 'Bomba', kind: 'consumable', quantity: 2, weight: 1, equipped: false, magic: false, attuned: false, useEffect: { type: 'damage', amount: 3 } }).character;
    const id = c.inventory[0].id;
    let r = useItem(c, id);
    expect(r.character.inventory[0].quantity).toBe(1);
    r = useItem(r.character, id);
    expect(r.character.inventory.find((i) => i.id === id)).toBeUndefined(); // rimosso
    expect(r.character.journal.at(-1)?.text).toContain('3 danni');
  });

  it('errori: oggetto senza effetto, cariche esaurite, id inesistente', () => {
    let c = mkChar();
    c = addItem(c, { name: 'Corda', kind: 'gear', quantity: 1, weight: 5, equipped: false, magic: false, attuned: false }).character;
    expect(useItem(c, c.inventory[0].id).error).toMatch(/non ha un effetto/);
    expect(useItem(c, 'nope').error).toMatch(/non trovato/);
    c = addItem(c, { name: 'Bacchetta', kind: 'custom', quantity: 1, weight: 1, equipped: false, magic: true, attuned: false, charges: { current: 0, max: 3 }, useEffect: { type: 'damage', amount: 1 } }).character;
    expect(useItem(c, c.inventory[1].id).error).toMatch(/carica/);
  });
});

describe('transferItem (master sposta oggetto tra giocatori)', () => {
  const reg = createRegistry();
  const camp = (): Campaign => ({
    id: 'c1', name: 'Test', passwordHash: 'x',
    houseRules: { ...DEFAULT_HOUSE_RULES }, custom: {},
    players: [
      { id: 'm', name: 'Master', role: 'master' },
      { id: 'p1', name: 'Eroe', role: 'player' },
      { id: 'p2', name: 'Altro', role: 'player' },
    ],
    characters: {
      p1: { id: 'ch1', name: 'Eroe', inventory: [{ id: 'i1', name: 'Pozione', kind: 'consumable', quantity: 1, weight: 0.5, equipped: false, magic: false, attuned: false }] } as unknown as Character,
      p2: { id: 'ch2', name: 'Altro', inventory: [] } as unknown as Character,
    },
    combat: null,
    groupInventory: [],
    groupCurrency: { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 },
    notes: '', chat: [],
    stats: { ...DEFAULT_STATS },
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  });

  it('il master sposta l\'oggetto da p1 a p2 (nuovo id) e logga l\'evento', () => {
    const [next, err] = applyCampaignAction(camp(), 'm', reg, { kind: 'transferItem', fromPlayerId: 'p1', toPlayerId: 'p2', itemId: 'i1' });
    expect(err).toBeUndefined();
    expect(next.characters.p1.inventory).toHaveLength(0);
    expect(next.characters.p2.inventory).toHaveLength(1);
    expect(next.characters.p2.inventory[0].name).toBe('Pozione');
    expect(next.characters.p2.inventory[0].id).not.toBe('i1');
    expect(next.events?.at(-1)?.text).toContain('Altro');
  });

  it('un giocatore non può trasferire; oggetto mancante = errore', () => {
    const [, err1] = applyCampaignAction(camp(), 'p1', reg, { kind: 'transferItem', fromPlayerId: 'p1', toPlayerId: 'p2', itemId: 'i1' });
    expect(err1).toMatch(/Solo il master/);
    const [, err2] = applyCampaignAction(camp(), 'm', reg, { kind: 'transferItem', fromPlayerId: 'p1', toPlayerId: 'p2', itemId: 'nope' });
    expect(err2).toMatch(/non trovato/);
  });
});
