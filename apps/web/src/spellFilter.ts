import type { School, SpellDef } from '@dnd5e/core';

/** tutte le scuole di magia (ordine alfabetico inglese, come gli slug) */
export const SCHOOLS: School[] = [
  'abjuration', 'conjuration', 'divination', 'enchantment', 'evocation', 'illusion', 'necromancy', 'transmutation',
];

export interface SpellFilter {
  /** testo libero: match su nome O descrizione */
  q: string;
  level: number | ''; // '' = tutti
  school: School | ''; // '' = tutte
  classId: string; // '' = tutte le classi del PG
  favOnly: boolean;
  favs: string[];
  /** tipo di azione dal castingTime: '' = tutte, 'azione' | 'bonus' | 'reazione' */
  action?: '' | 'azione' | 'bonus' | 'reazione';
}

/** filtra la lista incantesimi (grimorio) secondo ricerca + filtri; ordina per livello poi nome */
export function filterSpells(list: SpellDef[], f: SpellFilter): SpellDef[] {
  const q = f.q.trim().toLowerCase();
  return list
    .filter((s) => {
      if (q && !s.name.toLowerCase().includes(q) && !(s.description ?? '').toLowerCase().includes(q)) return false;
      if (f.level !== '' && s.level !== f.level) return false;
      if (f.school && s.school !== f.school) return false;
      if (f.classId && !(s.classes ?? []).includes(f.classId)) return false;
      if (f.favOnly && !f.favs.includes(s.id)) return false;
      if (f.action && !s.castingTime.toLowerCase().includes(f.action)) return false;
      return true;
    })
    .sort((a, b) => a.level - b.level || a.name.localeCompare(b.name, 'it'));
}
