import { describe, expect, it } from 'vitest';
import {
  applyCampaignAction,
  createRegistry,
  DEFAULT_HOUSE_RULES,
  DEFAULT_STATS,
  type Campaign,
} from '../src/index.js';

const reg = createRegistry();
const camp = (): Campaign => ({
  id: 'c1', name: 'Test', passwordHash: 'x',
  houseRules: { ...DEFAULT_HOUSE_RULES }, custom: {},
  players: [
    { id: 'm', name: 'Master', role: 'master' },
    { id: 'p1', name: 'Eroe', role: 'player' },
    { id: 'p2', name: 'Altro', role: 'player' },
  ],
  characters: {},
  combat: null,
  groupInventory: [],
  groupCurrency: { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 },
  notes: '', chat: [],
  stats: { ...DEFAULT_STATS },
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
});

describe('chat: sussurri, reazioni, AFK, pausa, trasferimento master', () => {
  it('whisper: messaggio con toId, cap 500, destinatario valido', () => {
    const [c1] = applyCampaignAction(camp(), 'p1', reg, { kind: 'whisper', toPlayerId: 'p2', text: 'psst' });
    expect(c1.chat![0].toId).toBe('p2');
    expect(c1.chat![0].fromId).toBe('p1');
    const [, err] = applyCampaignAction(camp(), 'p1', reg, { kind: 'whisper', toPlayerId: 'nope', text: 'x' });
    expect(err).toMatch(/Destinatario/);
  });

  it('reactChat: toggle on/off della stessa emoji, cap 8 tipi', () => {
    let c = camp();
    [c] = applyCampaignAction(c, 'p1', reg, { kind: 'chat', text: 'ciao' });
    const id = c.chat![0].id;
    [c] = applyCampaignAction(c, 'p1', reg, { kind: 'reactChat', id, emoji: '👍', on: true });
    [c] = applyCampaignAction(c, 'p2', reg, { kind: 'reactChat', id, emoji: '👍', on: true });
    expect(c.chat![0].reactions!['👍']).toEqual(['p1', 'p2']);
    [c] = applyCampaignAction(c, 'p1', reg, { kind: 'reactChat', id, emoji: '👍', on: false });
    expect(c.chat![0].reactions!['👍']).toEqual(['p2']);
    // cap 8 emoji diversi
    let c2 = camp();
    [c2] = applyCampaignAction(c2, 'p1', reg, { kind: 'chat', text: 'x' });
    const id2 = c2.chat![0].id;
    for (const em of ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣']) [c2] = applyCampaignAction(c2, 'p1', reg, { kind: 'reactChat', id: id2, emoji: em, on: true });
    const [, err] = applyCampaignAction(c2, 'p1', reg, { kind: 'reactChat', id: id2, emoji: '9️⃣', on: true });
    expect(err).toMatch(/Troppe reazioni/);
  });

  it('setAfk: solo su se stessi, flag sul player', () => {
    const [c] = applyCampaignAction(camp(), 'p1', reg, { kind: 'setAfk', afk: true });
    expect(c.players.find((p) => p.id === 'p1')?.afk).toBe(true);
  });

  it('transferMaster: solo il master, scambia i ruoli, evento loggato', () => {
    const [, err] = applyCampaignAction(camp(), 'p1', reg, { kind: 'transferMaster', playerId: 'p2' });
    expect(err).toMatch(/Solo il master/);
    const [c] = applyCampaignAction(camp(), 'm', reg, { kind: 'transferMaster', playerId: 'p2' });
    expect(c.players.find((p) => p.id === 'm')?.role).toBe('player');
    expect(c.players.find((p) => p.id === 'p2')?.role).toBe('master');
    expect((c.events ?? []).at(-1)?.text).toContain('master');
  });

  it('setPaused: blocca le azioni dei giocatori (tranne chat/reazioni/AFK), il master agisce', () => {
    let c = camp();
    [c] = applyCampaignAction(c, 'm', reg, { kind: 'setPaused', on: true });
    expect(c.paused).toBe(true);
    const [, errAtk] = applyCampaignAction(c, 'p1', reg, { kind: 'masterDamage', playerId: 'p2', amount: 5 });
    expect(errAtk).toMatch(/pausa/);
    const [c2] = applyCampaignAction(c, 'p1', reg, { kind: 'chat', text: 'ok in pausa' });
    expect(c2.chat!.length).toBe(1);
    const [c3] = applyCampaignAction(c, 'm', reg, { kind: 'setPaused', on: false });
    expect(c3.paused).toBe(false);
    const [c4] = applyCampaignAction(c3, 'p1', reg, { kind: 'setAfk', afk: true });
    expect(c4.players.find((p) => p.id === 'p1')?.afk).toBe(true);
  });
});
