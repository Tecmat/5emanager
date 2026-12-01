import { describe, expect, it, beforeAll, beforeEach, afterAll } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import WebSocket from 'ws';

const DATA_DIR = mkdtempSync(join(tmpdir(), 'dnd5e-rem-'));
process.env.DND5E_DATA_DIR = DATA_DIR;
process.env.DND5E_REMINDER_SWEEP_MS = '500'; // sweeper veloce nei test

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
  const f = accounts.loadAccountsFile();
  f.accounts = {
    bob: {
      username: 'bob', passwordHash: hashPassword('pw'), characters: {}, createdAt: new Date().toISOString(),
      role: 'user', savedP2PCampaigns: {}, totp: null, passkeys: [], reminders: [],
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
        const existing = messages.find((m) => pred(m));
        if (existing) return res(existing);
        const w = { pred, resolve: res };
        waiters.push(w);
        setTimeout(() => { const i = waiters.indexOf(w); if (i >= 0) { waiters.splice(i, 1); rej(new Error('timeout')); } }, timeoutMs);
      }),
    }));
  });
}

describe('promemoria server (push WS + /api/reminders)', () => {
  it('addServerReminder/dueServerReminders: scaduti una sola volta', () => {
    const past = new Date(Date.now() - 60_000).toISOString();
    const future = new Date(Date.now() + 3_600_000).toISOString();
    accounts.addServerReminder('bob', 'Sessione tra poco', past);
    accounts.addServerReminder('bob', 'Sessione domani', future);
    expect(accounts.listServerReminders('bob').length).toBe(2);
    const due = accounts.dueServerReminders();
    expect(due.length).toBe(1);
    expect(due[0].reminder.text).toBe('Sessione tra poco');
    // seconda chiamata: niente (gia' marcati done)
    expect(accounts.dueServerReminders().length).toBe(0);
  });

  it('WS: login + addReminder via action -> reminders list; /api/reminders GET/POST/DELETE', async () => {
    const c = await connect();
    c.send({ t: 'login', username: 'bob', password: 'pw' });
    const auth = await c.waitFor((m) => m.t === 'auth');
    const at = new Date(Date.now() + 3_600_000).toISOString();
    c.send({ t: 'action', action: { kind: 'addReminder', text: 'Tiro boss', at } });
    const added = await c.waitFor((m) => m.t === 'reminderAdded');
    expect(added.reminder.text).toBe('Tiro boss');
    const list = await c.waitFor((m) => m.t === 'reminders');
    expect(list.reminders.length).toBe(1);

    // HTTP con Bearer
    const r = await fetch(`http://127.0.0.1:${port}/api/reminders`, { headers: { authorization: `Bearer ${auth.token}` } });
    expect(r.status).toBe(200);
    const j = (await r.json()) as { reminders: unknown[] };
    expect(j.reminders.length).toBe(1);

    const rp = await fetch(`http://127.0.0.1:${port}/api/reminders`, {
      method: 'POST',
      headers: { authorization: `Bearer ${auth.token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ text: 'Secondo', at }),
    });
    expect(rp.status).toBe(200);
    expect(accounts.listServerReminders('bob').length).toBe(2);

    const id = accounts.listServerReminders('bob')[0].id;
    const rd = await fetch(`http://127.0.0.1:${port}/api/reminders?id=${id}`, { method: 'DELETE', headers: { authorization: `Bearer ${auth.token}` } });
    expect(rd.status).toBe(200);
    expect(accounts.listServerReminders('bob').length).toBe(1);

    // senza auth -> 401
    expect((await fetch(`http://127.0.0.1:${port}/api/reminders`)).status).toBe(401);
    c.ws.close();
  }, 20000);

  it('sweeper: promemoria scaduto -> push WS al client loggato', async () => {
    // promemoria scaduto 1 minuto fa
    accounts.addServerReminder('bob', 'Scaduto!', new Date(Date.now() - 60_000).toISOString());
    const c = await connect();
    c.send({ t: 'login', username: 'bob', password: 'pw' });
    await c.waitFor((m) => m.t === 'auth');
    // il sweeper gira ogni 30s: aspettiamo il push (timeout 40s)
    const push = await c.waitFor((m) => m.t === 'push' && m.kind === 'reminder', 15_000);
    expect(push.reminder.text).toBe('Scaduto!');
    // dopo il push e' marcato done
    expect(accounts.listServerReminders('bob').every((r) => r.done)).toBe(true);
    c.ws.close();
  }, 30_000);
});
