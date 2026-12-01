import { describe, expect, it, beforeAll, afterAll } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import WebSocket from 'ws';

process.env.DND5E_DATA_DIR = mkdtempSync(join(tmpdir(), 'dnd5e-whisper-'));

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

describe('sussurri (whisper) in chat', () => {
  it('il sussurro arriva a mittente, destinatario e master, ma non agli altri giocatori', async () => {
    const master = await connect();
    master.send({ t: 'create', name: 'Master', password: 'pw', campaignName: 'Whisp' });
    const w = await master.waitFor((m) => m.t === 'welcome');
    const cid = w.campaign.id;

    const a = await connect();
    a.send({ t: 'join', campaignId: cid, password: 'pw', name: 'A' });
    const wa = await a.waitFor((m) => m.t === 'welcome');
    const aId = wa.you.id;

    const b = await connect();
    b.send({ t: 'join', campaignId: cid, password: 'pw', name: 'B' });
    const wb = await b.waitFor((m) => m.t === 'welcome');
    const bId = wb.you.id;

    const c = await connect();
    c.send({ t: 'join', campaignId: cid, password: 'pw', name: 'C' });
    await c.waitFor((m) => m.t === 'welcome');

    a.send({ t: 'action', action: { kind: 'whisper', toPlayerId: bId, text: 'segreto per B' } });

    // A (mittente) e B (destinatario) lo vedono
    const toA = await a.waitFor((m) => m.t === 'state' && (m.campaign.chat ?? []).some((x: any) => x.text === 'segreto per B'));
    expect(toA.campaign.chat.some((x: any) => x.toId === bId)).toBe(true);
    const toB = await b.waitFor((m) => m.t === 'state' && (m.campaign.chat ?? []).some((x: any) => x.text === 'segreto per B'));
    expect(toB.campaign.chat.length).toBe(1);
    // il master lo vede (moderazione)
    const toM = await master.waitFor((m) => m.t === 'state' && (m.campaign.chat ?? []).some((x: any) => x.text === 'segreto per B'));
    expect(toM.campaign.chat.length).toBe(1);
    // C (altro giocatore) NON deve riceverlo: aspetta un nuovo state e verifica che non contenga il sussurro
    await c.waitFor((m) => m.t === 'state' && m.campaign.updatedAt !== w.campaign.updatedAt);
    const cStates = c.messages.filter((m) => m.t === 'state');
    expect(cStates.every((m) => !(m.campaign.chat ?? []).some((x: any) => x.text === 'segreto per B'))).toBe(true);
    // e la chat di C resta vuota (oppure contiene solo messaggi pubblici)
    const lastC = cStates.at(-1);
    expect((lastC.campaign.chat ?? []).filter((x: any) => x.toId).length).toBe(0);

    // rate limit chat: max 8 messaggi (chat+sussurri) ogni 10 s per connessione.
    // A ha già mandato 1 sussurro, quindi restano 7 slot: il 8° spam viene rifiutato
    for (let i = 0; i < 7; i++) a.send({ t: 'action', action: { kind: 'chat', text: `spam ${i}` } });
    await a.waitFor((m) => m.t === 'state' && (m.campaign.chat ?? []).filter((x: any) => x.text.startsWith('spam')).length === 7);
    a.send({ t: 'action', action: { kind: 'chat', text: 'spam 8' } });
    const err = await a.waitFor((m) => m.t === 'error');
    expect(err.message).toMatch(/Troppe chat/);

    master.ws.close(); a.ws.close(); b.ws.close(); c.ws.close();
  });
});
