// @vitest-environment jsdom
/**
 * Store: togglePin e duplicateSheet (pin + duplica da Home).
 * duplicateSheet deve copiare la scheda con nuovo id e nome scelto SENZA cambiare
 * la scheda attiva; togglePin deve persistere i pin in dnd5e.sheets.v2.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { createCharacter, type Character } from '@dnd5e/core';
import { createSrdRegistry } from '@dnd5e/data-srd';

beforeAll(() => {
  (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
});

function makeChar(name: string): Character {
  const reg = createSrdRegistry();
  const res = createCharacter({
    name,
    raceId: 'human',
    subraceId: 'human-standard',
    classId: 'fighter',
    abilityScores: { str: 16, dex: 14, con: 15, int: 10, wis: 12, cha: 8 },
    skillChoices: ['athletics', 'perception'],
  }, reg);
  if (!res.character) throw new Error(res.errors.join(', '));
  return res.character;
}

describe('store: pin e duplica scheda', () => {
  it('createSheet -> togglePin -> duplicateSheet con nome, activeId invariato, persistenza coerente', async () => {
    localStorage.clear();
    const { StoreProvider, useStore, SHEETS_KEY } = await import('../src/store.js');

    let api: ReturnType<typeof useStore> | null = null;
    function Probe() {
      const s = useStore();
      api = s;
      return (
        <div id="state">
          {JSON.stringify({
            count: s.sheets.length,
            names: s.sheets.map((x) => x.name),
            pinned: s.pinned,
            activeId: s.sheets.find((x) => x.id === (s as unknown as { char: Character | null }).char?.id)?.id ?? null,
          })}
        </div>
      );
    }

    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    await act(async () => { root.render(<StoreProvider><Probe /></StoreProvider>); });
    await act(async () => { await new Promise((r) => setTimeout(r, 200)); });

    const char = makeChar('Aldric');
    await act(async () => { api!.createSheet(char); });
    let st = JSON.parse(container.querySelector('#state')!.textContent!);
    expect(st.count).toBe(1);
    expect(st.names).toEqual(['Aldric']);

    // pin sulla scheda
    await act(async () => { api!.togglePin(char.id); });
    st = JSON.parse(container.querySelector('#state')!.textContent!);
    expect(st.pinned).toEqual([char.id]);

    // duplica con nome scelto: nuovo id, nome nuovo, activeId invariato
    await act(async () => { api!.duplicateSheet(char.id, 'Aldric copia'); });
    st = JSON.parse(container.querySelector('#state')!.textContent!);
    expect(st.count).toBe(2);
    expect(st.names).toContain('Aldric copia');
    expect(st.activeId).toBe(char.id);

    // persistenza: pinned e entrambe le schede in dnd5e.sheets.v2
    await act(async () => { await new Promise((r) => setTimeout(r, 200)); });
    const stored = JSON.parse(localStorage.getItem(SHEETS_KEY) ?? 'null');
    expect(stored).toBeTruthy();
    expect(stored.pinned).toEqual([char.id]);
    expect(Object.keys(stored.sheets).length).toBe(2);
    expect(stored.activeId).toBe(char.id);
    const copy = Object.values(stored.sheets).find((s) => (s as Character).name === 'Aldric copia') as Character;
    expect(copy).toBeTruthy();
    expect(copy.id).not.toBe(char.id);

    // un-pin rimuove
    await act(async () => { api!.togglePin(char.id); });
    st = JSON.parse(container.querySelector('#state')!.textContent!);
    expect(st.pinned).toEqual([]);

    await act(async () => { root.unmount(); });
    container.remove();
  });
});
