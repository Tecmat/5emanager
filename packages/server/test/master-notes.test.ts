import { describe, expect, it, beforeAll, afterAll } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import WebSocket from 'ws';

process.env.DND5E_DATA_DIR = mkdtempSync(join(tmpdir(), 'dnd5e-masternotes-'));

let server: Awaited<ReturnType<typeof import('../src/index.js').createDndServer>>;
let port: number;

beforeAll(async () => {
  const mod = await import('../src/index.js');
  server = await mod.createDndServer(0, '127.0.0.1');
  port = server.port;
});

afterAll(async () => {
  for (const client of server.wss.clients) client.terminate();
  server.wss.close();
  await new Promise((r) => server.http.close(r));
}, 20000);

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
    ws.on('open', () => {
      resolve({
        ws, messages,
        send: (m) => ws.send(JSON.stringify(m)),
        waitFor: (pred, timeoutMs = 4000) => new Promise((res, rej) => {
          const found = messages.find(pred);
          if (found) return res(found);
          waiters.push({ pred, resolve: res });
          setTimeout(() => rej(new Error('timeout waitFor')), timeoutMs);
        }),
      });
    });
  });
}

describe('note private del master (masterNotes)', () => {
  it('il server manda masterNotes solo al master, agli altri giocatori arriva undefined', async () => {
    const master = await connect();
    master.send({ t: 'create', name: 'Master', password: 'pw', campaignName: 'NotePrivate' });
    const w = await master.waitFor((m) => m.t === 'welcome');
    const cid = w.campaign.id;

    const player = await connect();
    player.send({ t: 'join', campaignId: cid, password: 'pw', name: 'Eroe' });
    await player.waitFor((m) => m.t === 'welcome');

    master.send({ t: 'action', action: { kind: 'setMasterNotes', text: 'il boss è un doppiogiochista' } });

    const toMaster = await master.waitFor((m) => m.t === 'state' && m.campaign.masterNotes === 'il boss è un doppiogiochista');
    expect(toMaster.campaign.masterNotes).toBe('il boss è un doppiogiochista');

    // dopo lo strip la chiave sparisce proprio dal JSON (undefined non viene serializzato)
    const toPlayer = await player.waitFor((m) => m.t === 'state' && !('masterNotes' in m.campaign) && m.campaign.id === cid && m.campaign.updatedAt !== w.campaign.updatedAt);
    expect('masterNotes' in toPlayer.campaign).toBe(false);
    expect(toPlayer.campaign.masterNotes).toBeUndefined();
    // il resto dello stato arriva comunque (es. id campagna)
    expect(toPlayer.campaign.id).toBe(cid);

    master.ws.close();
    player.ws.close();
  });
});
