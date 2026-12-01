// @vitest-environment jsdom
/**
 * Regressione: "Clona" su una scheda pregen in Home deve creare la scheda locale,
 * selezionarla E aprirla. Prima del fix, createSheet + selectSheet nello stesso
 * handler sovrascrivevano lo stato con la closure stantia (activeId senza la nuova
 * scheda in sheets): char restava null, la vista rimaneva su Home e lo stato
 * corrotto veniva persistito.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';

beforeAll(() => {
  (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  if (!window.matchMedia) {
    window.matchMedia = ((q: string) => ({ matches: false, media: q, onchange: null, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {}, dispatchEvent: () => false })) as unknown as typeof window.matchMedia;
  }
  if (!(window as unknown as { ResizeObserver?: unknown }).ResizeObserver) {
    (window as unknown as { ResizeObserver: unknown }).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
  }
  if (!Element.prototype.scrollIntoView) Element.prototype.scrollIntoView = () => {};
});

describe('clona pregen da Home', () => {
  it('clicca "Clona": la scheda viene creata, selezionata, aperta e persistita in modo coerente', async () => {
    localStorage.clear();
    localStorage.setItem('dnd5e.onboarded.v1', '1');
    const { StoreProvider, SHEETS_KEY } = await import('../src/store.js');
    const { NetProvider } = await import('../src/netStore.js');
    const App = (await import('../src/App.js')).default;
    const { PREGEN_DATA } = await import('@dnd5e/data-srd');

    const pageErrors: string[] = [];
    const onErr = (e: ErrorEvent) => pageErrors.push(e.message);
    window.addEventListener('error', onErr);

    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    await act(async () => {
      root.render(<StoreProvider><NetProvider><App /></NetProvider></StoreProvider>);
    });
    await act(async () => { await new Promise((r) => setTimeout(r, 300)); });

    const cloneBtns = [...container.querySelectorAll('button')].filter((b) => /Clona/.test(b.textContent ?? ''));
    expect(cloneBtns.length).toBe(PREGEN_DATA.length);

    await act(async () => { cloneBtns[0].click(); });
    await act(async () => { await new Promise((r) => setTimeout(r, 400)); });

    expect(pageErrors).toEqual([]);
    // la vista passa alla scheda clonata: l'header mostra il nome del personaggio
    expect(container.querySelector('header h1')?.textContent).toContain(PREGEN_DATA[0].name);
    // lo stato persistito è coerente: activeId esiste dentro sheets
    const stored = JSON.parse(localStorage.getItem(SHEETS_KEY) ?? 'null') as
      | { activeId: string | null; sheets: Record<string, { name: string }> }
      | null;
    expect(stored).toBeTruthy();
    expect(stored!.activeId).toBeTruthy();
    expect(Object.keys(stored!.sheets)).toContain(stored!.activeId!);
    expect(stored!.sheets[stored!.activeId!].name).toBe(PREGEN_DATA[0].name);

    window.removeEventListener('error', onErr);
    await act(async () => { root.unmount(); });
    container.remove();
  });
});
