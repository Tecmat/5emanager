// @vitest-environment jsdom
/**
 * Render della tab Campagna in stato "online": verifica che la vista campagna
 * (con la card promemoria e il log eventi) non crashi a runtime.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import React, { act, useEffect } from 'react';
import { createRoot } from 'react-dom/client';

beforeAll(() => {
  (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  if (!window.matchMedia) {
    window.matchMedia = ((q: string) => ({
      matches: false, media: q, onchange: null,
      addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {},
      dispatchEvent: () => false,
    })) as unknown as typeof window.matchMedia;
  }
  if (!(window as unknown as { ResizeObserver?: unknown }).ResizeObserver) {
    (window as unknown as { ResizeObserver: unknown }).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
  }
  if (!Element.prototype.scrollIntoView) Element.prototype.scrollIntoView = () => {};
});

describe('CampaignTab in campagna (online)', () => {
  it('renderizza header campagna + card promemoria senza errori', async () => {
    localStorage.setItem('dnd5e.onboarded.v1', '1');
    const { StoreProvider } = await import('../src/store.js');
    const { NetProvider, useNet } = await import('../src/netStore.js');
    const CampaignTab = (await import('../src/CampaignTab.js')).default;
    const { DEFAULT_HOUSE_RULES, DEFAULT_STATS } = await import('@dnd5e/core');

    const campaign = {
      id: 'camp1', name: 'E2E Multiplayer', passwordHash: 'x',
      houseRules: { ...DEFAULT_HOUSE_RULES }, custom: {},
      players: [{ id: 'm', name: 'Host', role: 'master' }],
      characters: {}, combat: null, groupInventory: [],
      groupCurrency: { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 },
      notes: '', chat: [], stats: { ...DEFAULT_STATS },
      reminders: [{ id: 'r1', playerId: 'm', at: '2026-12-31T20:00:00.000Z', text: 'Sessione!', active: true }],
      events: [{ at: '2026-01-01T00:00:00.000Z', kind: 'reminder', text: 'Master imposta un promemoria' }],
      createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z',
    } as never;

    function Inject() {
      const { setConn } = useNet();
      useEffect(() => { setConn({ phase: 'online', campaign, you: (campaign as { players: unknown[] }).players[0] } as never); }, []);
      return null;
    }

    const errors: string[] = [];
    const onErr = (e: ErrorEvent) => errors.push(e.message);
    window.addEventListener('error', onErr);

    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    await act(async () => {
      root.render(
        <StoreProvider>
          <NetProvider>
            <Inject />
            <CampaignTab />
          </NetProvider>
        </StoreProvider>,
      );
    });
    await act(async () => { await new Promise((r) => setTimeout(r, 250)); });

    const h3s = [...container.querySelectorAll('h3')].map((h) => h.textContent ?? '');
    console.log('H3 renderizzati:', JSON.stringify(h3s));
    window.removeEventListener('error', onErr);
    expect(errors).toEqual([]);
    expect(h3s.some((h) => h.includes('E2E Multiplayer'))).toBe(true);
    expect(h3s.some((h) => h.includes('Promemoria'))).toBe(true);
    expect(container.textContent).toContain('Sessione!');
  });
});
