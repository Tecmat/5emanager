import { describe, expect, it, beforeAll, beforeEach, afterAll } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import WebSocket from 'ws';
import { loadAccountsFile, saveAccountsFile, linkAccountCampaign, listAccountCampaigns, getAccount } from '../src/accounts.js';

const DATA_DIR = mkdtempSync(join(tmpdir(), 'dnd5e-acc-camp-'));
process.env.DND5E_DATA_DIR = DATA_DIR;

let server: Awaited<ReturnType<typeof import('../src/index.js').createDndServer>>;
let port: number;
let hashPassword: (pw: string) => string;
let accounts: typeof import('../src/accounts.js');

beforeAll(async () => {
  const camp = await import('../src/campaign.js');
  hashPassword = camp.hashPassword;
  accounts = await import('../src/accounts.js');
  const mod = await import('../src/index.js');
  server = await mod.createDndServer(0, '127.0.0.1');
  port = server.port;
});

afterAll(async () => {
  for (const client of server.wss.clients) client.terminate();
  server.wss.close();
  await new Promise((r) => server.http.close(r));
  rmSync(DATA_DIR, { recursive: true, force: true });
}, 20000);

beforeEach(() => {
  // reset del file accounts con un utente di test
  const f = accounts.loadAccountsFile();
  f.accounts = {
    alice: {
      username: 'alice', passwordHash: hashPassword('pw'), characters: {}, createdAt: new Date().toISOString(),
      role: 'user', savedP2PCampaigns: {}, totp: null, passkeys: [], campaigns: {},
    },
  };
  accounts.saveAccountsFile(f);
});

interface Client {
  ws: WebSocket;
  messages: any[];
  send: (m: unknown) => void;
  waitFor: (pred: (m: any) => boolean, timeoutMs?: number) => Promise<any>;
}

function connect(): Promise<Client> {
  return new Promise((resolve) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}`);
    const messages: any[] = [];
    const waiters: { pred: (m: any) => boolean; resolve: (m: any) => void }[] = [];
    ws.on('message', (d) => {
      const m = JSON.parse(d.toString());
      messages.push(m);
      for (let i = waiters.length - 1; i >= 0; i--) {
        if (waiters[i].pred(m)) { waiters[i].resolve(m); waiters.splice(i, 1); }
      }
    });
    ws.on('open', () => resolve({
      ws, messages,
      send: (m) => ws.send(JSON.stringify(m)),
      waitFor: (pred, timeoutMs = 20000) => new Promise((res, rej) => {
        const w = { pred, resolve: res };
        waiters.push(w);
        setTimeout(() => { const i = waiters.indexOf(w); if (i >= 0) { waiters.splice(i, 1); rej(new Error('timeout')); } }, timeoutMs);
      }),
    }));
  });
}

describe('account campaigns: link su create/join + /api/campaigns', () => {
  it('linkAccountCampaign/listAccountCampaigns: upsert e ordinamento per data', () => {
    accounts.linkAccountCampaign('alice', { id: 'c1', name: 'Campagna Uno', role: 'master', playerToken: 't1', updatedAt: '2026-12-01T00:00:00Z' });
    accounts.linkAccountCampaign('alice', { id: 'c2', name: 'Campagna Due', role: 'player', playerToken: 't2', updatedAt: '2026-12-02T00:00:00Z' });
    accounts.linkAccountCampaign('alice', { id: 'c1', name: 'Rinominata', role: 'master', playerToken: 't1', updatedAt: '2026-12-03T00:00:00Z' });
    const list = listAccountCampaigns('alice');
    expect(list.map((c) => c.id)).toEqual(['c1', 'c2']);
    expect(list[0].name).toBe('Rinominata');
    expect(accounts.getAccount('alice')?.campaigns?.['c1']?.playerToken).toBe('t1');
  });

  it('WS create con sessione account -> link; /api/campaigns GET/DELETE con Bearer; 401 senza auth', async () => {
    const c0 = await connect();
    c0.send({ t: 'login', username: 'alice', password: 'pw' });
    const auth = await c0.waitFor((m) => m.t === 'auth');
    expect(auth.token).toBeTruthy();

    c0.send({ t: 'create', name: 'Alice', password: 'pw', campaignName: 'La mia campagna', playerToken: 'tok-abc' });
    const w = await c0.waitFor((m) => m.t === 'welcome');
    expect(w.campaign.name).toBe('La mia campagna');

    const links = listAccountCampaigns('alice');
    expect(links.length).toBe(1);
    expect(links[0]).toMatchObject({ id: w.campaign.id, name: 'La mia campagna', role: 'master', playerToken: 'tok-abc' });

    const r = await fetch(`http://127.0.0.1:${port}/api/campaigns`, { headers: { authorization: `Bearer ${auth.token}` } });
    expect(r.status).toBe(200);
    expect(((await r.json()) as { campaigns: unknown[] }).campaigns.length).toBe(1);

    const rd = await fetch(`http://127.0.0.1:${port}/api/campaigns?id=${w.campaign.id}`, { method: 'DELETE', headers: { authorization: `Bearer ${auth.token}` } });
    expect(rd.status).toBe(200);
    expect(listAccountCampaigns('alice').length).toBe(0);

    const r401 = await fetch(`http://127.0.0.1:${port}/api/campaigns`);
    expect(r401.status).toBe(401);
    c0.ws.close();
  }, 20000);

  it('WS join con sessione account -> link come player con token di rientro', async () => {
    const master = await connect();
    master.send({ t: 'create', name: 'Master', password: 'pw', campaignName: 'Coop', playerToken: 'tok-master' });
    const w = await master.waitFor((m) => m.t === 'welcome');
    const cid = w.campaign.id as string;

    const c1 = await connect();
    c1.send({ t: 'login', username: 'alice', password: 'pw' });
    await c1.waitFor((m) => m.t === 'auth');
    c1.send({ t: 'join', campaignId: cid, password: 'pw', name: 'Alice', playerToken: 'tok-alice' });
    const wj = await c1.waitFor((m) => m.t === 'welcome');
    expect(wj.you.role).toBe('player');

    const links = listAccountCampaigns('alice');
    expect(links.some((l) => l.id === cid && l.role === 'player' && l.playerToken === 'tok-alice')).toBe(true);

    master.ws.close();
    c1.ws.close();
  }, 20000);
});
