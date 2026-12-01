// @vitest-environment jsdom
/**
 * Lotto 8 (76): sync live fra 2 tab via BroadcastChannel — due StoreProvider nello
 * stesso processo condividono il canale 'dnd5e.store.v1': una modifica fatta su uno
 * si propaga all'altro (senza loop infinito).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { createCharacter, type Character } from '@dnd5e/core';
import { createSrdRegistry } from '@dnd5e/data-srd';

beforeAll(() => {
  (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
});

function makeChar(name: string): Character {
  const reg = createSrdRegistry();
  const res = createCharacter({
    name, raceId: 'human', subraceId: 'human-standard', classId: 'fighter',
    abilityScores: { str: 16, dex: 14, con: 15, int: 10, wis: 12, cha: 8 },
    skillChoices: ['athletics', 'perception'],
  }, reg);
  if (!res.character) throw new Error(res.errors.join(', '));
  return res.character;
}

async function mountProbe() {
  const { StoreProvider, useStore } = await import('../src/store.js');
  let api: ReturnType<typeof useStore> | null = null;
  function Probe() {
    const s = useStore();
    api = s;
    return <div>{s.sheets.map((x) => x.name).join(',')}</div>;
  }
  const el = document.createElement('div');
  document.body.appendChild(el);
  const root: Root = createRoot(el);
  await act(async () => { root.render(<StoreProvider><Probe /></StoreProvider>); });
  await act(async () => { await new Promise((r) => setTimeout(r, 50)); }); // loadSheetsAsync
  return { root, el, getApi: () => api as unknown as ReturnType<typeof useStore> };
}

describe('BroadcastChannel: sync fra 2 tab (2 provider)', () => {
  it('createSheet su una tab appare sull\'altra', async () => {
    localStorage.clear();
    const a = await mountProbe();
    const b = await mountProbe();
    const char = makeChar('Eroe Sincronizzato');
    await act(async () => { a.getApi().createSheet(char); });
    // il messaggio BroadcastChannel è asincrono: aspetto che B lo riceva
    await act(async () => {
      for (let i = 0; i < 50 && b.getApi().sheets.length === 0; i++) await new Promise((r) => setTimeout(r, 20));
    });
    expect(b.getApi().sheets.map((x) => x.name)).toContain('Eroe Sincronizzato');
    // activeId sincronizzato anche lui (char = scheda attiva)
    expect(b.getApi().char?.id).toBe(char.id);
    a.root.unmount();
    b.root.unmount();
  }, 15000);
});
