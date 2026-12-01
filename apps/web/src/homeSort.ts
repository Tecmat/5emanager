import { totalLevel, type Character } from '@dnd5e/core';

export type HomeSort = 'updated' | 'name' | 'level';
export const HOME_SORT_KEY = 'dnd5e.homeSort.v1';

export function loadHomeSort(): HomeSort {
  try {
    const v = localStorage.getItem(HOME_SORT_KEY);
    if (v === 'name' || v === 'level' || v === 'updated') return v;
  } catch { /* storage non disponibile */ }
  return 'updated';
}

export function saveHomeSort(mode: HomeSort): void {
  try { localStorage.setItem(HOME_SORT_KEY, mode); } catch { /* ignora */ }
}

/**
 * Ordina le schede di Home: prima le preferite (pin), poi secondo il criterio scelto
 * (default: ultime modificate, come prima).
 */
export function sortSheets(list: Character[], mode: HomeSort, pinned: string[]): Character[] {
  const pin = new Set(pinned);
  const cmp = (a: Character, b: Character): number => {
    if (mode === 'name') return a.name.localeCompare(b.name, 'it');
    if (mode === 'level') return totalLevel(b) - totalLevel(a) || (b.updatedAt ?? '').localeCompare(a.updatedAt ?? '');
    return (b.updatedAt ?? '').localeCompare(a.updatedAt ?? '');
  };
  return [...list].sort((a, b) => (pin.has(b.id) ? 1 : 0) - (pin.has(a.id) ? 1 : 0) || cmp(a, b));
}
