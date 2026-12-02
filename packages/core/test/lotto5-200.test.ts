import { describe, expect, it } from 'vitest';
import {
  castVote,
  exportCampaign,
  importCampaign,
  logAccess,
  mentionsOf,
  migrateCampaign,
  setHandRaised,
  setPlayerColor,
  startVote,
  type Campaign,
} from '../src/index.js';

function makeCampaign(): Campaign {
  return migrateCampaign({
    id: 'camp-1', name: 'Campagna', passwordHash: '', houseRules: {} as never,
    custom: {}, players: [
      { id: 'p1', name: 'Ana', role: 'master' },
      { id: 'p2', name: 'Bob', role: 'player' },
    ],
    characters: {}, combat: null, groupInventory: [], groupCurrency: { gp: 0, sp: 0, ep: 0, cp: 0, pp: 0 },
    notes: '', chat: [], stats: { kills: 0, damageDealt: 0, damageTaken: 0, healed: 0, spellsCast: 0, deaths: 0 },
  } as unknown as Campaign);
}

describe('Backlog 200 — Lotto 5 (multiplayer & server)', () => {
  it('142: mano alzata on/off', () => {
    let c = setHandRaised(makeCampaign(), 'p2', true);
    expect(c.players.find((p) => p.id === 'p2')?.handRaised).toBe(true);
    c = setHandRaised(c, 'p2', false);
    expect(c.players.find((p) => p.id === 'p2')?.handRaised).toBe(false);
  });

  it('143: votazione sì/no con un voto per giocatore, modificabile', () => {
    let c = startVote(makeCampaign(), 'p1', 'Andiamo avanti?');
    const v = c.votes![0];
    c = castVote(c, 'p2', v.id, true);
    c = castVote(c, 'p1', v.id, true);
    expect(c.votes![0].yes).toEqual(['p2', 'p1']);
    c = castVote(c, 'p2', v.id, false); // cambia voto
    expect(c.votes![0].yes).toEqual(['p1']);
    expect(c.votes![0].no).toEqual(['p2']);
  });

  it('145: access log con cap', () => {
    let c = logAccess(makeCampaign(), 'Ana', '10.0.0.1');
    expect(c.accessLog).toHaveLength(1);
    expect(c.accessLog![0]).toMatchObject({ user: 'Ana', ip: '10.0.0.1' });
  });

  it('148: menzioni @nome', () => {
    const c = makeCampaign();
    expect(mentionsOf('ciao @Bob!', c.players)).toEqual(['p2']);
    expect(mentionsOf('ciao a tutti', c.players)).toEqual([]);
  });

  it('149: colore giocatore', () => {
    let c = setPlayerColor(makeCampaign(), 'p2', '#ff0000');
    expect(c.players.find((p) => p.id === 'p2')?.color).toBe('#ff0000');
    c = setPlayerColor(c, 'p2', null);
    expect(c.players.find((p) => p.id === 'p2')?.color).toBeUndefined();
  });

  it('146: export/import campagna .5ecampaign round-trip', () => {
    const c = makeCampaign();
    const json = exportCampaign(c);
    const r = importCampaign(json);
    expect(r.ok).toBe(true);
    expect(r.campaign?.id).toBe('camp-1');
    expect(importCampaign('{}').ok).toBe(false);
    expect(importCampaign('non json').ok).toBe(false);
  });
});
