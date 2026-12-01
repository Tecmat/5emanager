// @vitest-environment jsdom
/** export inventario in Markdown/CSV */
import { describe, expect, it } from 'vitest';
import type { Character } from '@dnd5e/core';
import { inventoryRows, inventoryToCsv, inventoryToMarkdown, INV_HEADERS } from '../src/inventoryExport.js';

function mkChar(): Character {
  return {
    id: 'c1',
    name: 'Aldric',
    abilityScores: { str: 16, dex: 14, con: 15, int: 10, wis: 12, cha: 8 },
    currency: { cp: 12, sp: 3, ep: 0, gp: 7, pp: 1 },
    inventory: [
      { id: 'i1', name: 'Spada lunga', kind: 'weapon', quantity: 1, weight: 3, equipped: true, magic: false, attuned: false, slot: 'hand1', valueGp: 15, rarity: 'common' },
      { id: 'i2', name: 'Zaino', kind: 'gear', quantity: 1, weight: 5, equipped: false, magic: false, attuned: false },
      { id: 'i3', name: 'Pozione | rara', kind: 'consumable', quantity: 2, weight: 0.5, equipped: false, magic: true, attuned: false, containerId: 'i2', charges: { current: 2, max: 2 }, useEffect: { type: 'heal', amount: 5 } },
    ],
  } as unknown as Character;
}

describe('inventoryToMarkdown / inventoryToCsv', () => {
  it('righe: figli dopo genitori, con contenitore risolto', () => {
    const rows = inventoryRows(mkChar());
    expect(rows.map((r) => r[0])).toEqual(['Spada lunga (weapon)'.split(' ')[0] && 'Spada lunga', 'Zaino', 'Pozione | rara']);
    const pozione = rows.find((r) => r[0].startsWith('Pozione'))!;
    expect(pozione[7]).toBe('Zaino'); // contenitore
    expect(pozione[6]).toBe('2/2'); // cariche
  });
  it('markdown: header, tabella, pipe escaped, riepilogo peso/monete/tesoro', () => {
    const md = inventoryToMarkdown(mkChar());
    expect(md).toContain('# Inventario di Aldric');
    expect(md).toContain('| ' + INV_HEADERS.join(' | ') + ' |');
    expect(md).toContain('Pozione \\| rara'); // pipe escapata
    expect(md).toContain('Monete:');
    expect(md).toContain('Tesoro totale:');
  });
  it('csv: virgolette raddoppiate, una riga per oggetto', () => {
    const csv = inventoryToCsv(mkChar());
    const lines = csv.trim().split('\n');
    expect(lines.length).toBe(1 + 3);
    expect(lines[0]).toContain('"Oggetto"');
    expect(csv).toContain('"Pozione | rara"');
    expect(csv).toContain('"sì"'); // equipaggiato
  });
});
