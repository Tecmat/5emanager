// @vitest-environment jsdom
/** loadCustom deve caricare nel registry anche nemici custom e fighting styles (prima li ignorava) */
import { beforeAll, describe, expect, it } from 'vitest';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';

beforeAll(() => {
  (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
});

describe('loadCustom: nemici custom nel registry', () => {
  it('un enemy custom salvato in dnd5e.custom.v1 appare in reg.enemies', async () => {
    localStorage.clear();
    const enemy = { id: 'drago-cucciolo', name: 'Drago Cucciolo', hp: 20, ac: 13, speed: 30, source: 'custom' };
    const style = { id: 'stile-test', name: 'Stile Test', description: 'x', source: 'custom' };
    localStorage.setItem('dnd5e.custom.v1', JSON.stringify({
      classes: [], subclasses: [], races: [], spells: [], weapons: [], armors: [], feats: [],
      fightingStyles: [style], enemies: [enemy],
    }));
    const { StoreProvider, useStore } = await import('../src/store.js');
    let api: ReturnType<typeof useStore> | null = null;
    function Probe() { api = useStore(); return null; }
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    await act(async () => { root.render(<StoreProvider><Probe /></StoreProvider>); });
    await act(async () => { await new Promise((r) => setTimeout(r, 400)); });
    expect(api!.reg.enemies.get('drago-cucciolo')?.name).toBe('Drago Cucciolo');
    expect(api!.reg.fightingStyles.get('stile-test')?.name).toBe('Stile Test');
    // e resta disponibile anche lo SRD base
    expect(api!.reg.enemies.size).toBeGreaterThan(1);
    await act(async () => { root.unmount(); });
    container.remove();
  });
});
