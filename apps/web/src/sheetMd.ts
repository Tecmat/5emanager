import {
  armorClass,
  initiativeBonus,
  maxHp,
  passivePerception,
  proficiencyBonus,
  speedOf,
  totalLevel,
  type Character,
  type Registry,
} from '@dnd5e/core';

/**
 * Esporta la scheda personaggio come Markdown leggibile (per stamparla, archiviarla
 * o incollarla in un documento del master).
 */
export function sheetToMarkdown(char: Character, reg: Registry): string {
  const L: string[] = [];
  const raceDef = char.raceId ? reg.races.get(char.raceId) : undefined;
  const cls = (char.classLevels ?? [])
    .map((cl) => `${reg.classes.get(cl.classId)?.name ?? cl.classId} ${cl.level}`)
    .join(' / ');
  const subrace = char.subraceId ? raceDef?.subraces?.find((s) => s.id === char.subraceId)?.name : undefined;
  const bg = char.background ? reg.backgrounds.get(char.background)?.name ?? char.background : null;

  L.push(`# ${char.name}`, '');
  L.push(`- Razza: ${raceDef?.name ?? char.raceId ?? '—'}${subrace ? ` (${subrace})` : ''}`);
  L.push(`- Classe: ${cls || '—'} — Livello ${totalLevel(char)} — XP ${char.xp}${char.inspiration ? ' — ★ ispirazione' : ''}`);
  if (bg) L.push(`- Background: ${bg}`);
  if (char.alignment) L.push(`- Allineamento: ${char.alignment}`);
  L.push('');

  L.push('## Caratteristiche', '');
  for (const [ab, score] of Object.entries(char.abilityScores ?? {})) {
    const mod = Math.floor(((score as number) - 10) / 2);
    L.push(`- **${ab.toUpperCase()}** ${score} (${mod >= 0 ? '+' : ''}${mod})`);
  }
  L.push('');

  const ac = armorClass(char, reg);
  L.push('## Difesa e movimento', '');
  L.push(`- PF: ${char.hp.current}/${maxHp(char, reg)}${char.hp.temp ? ` (+${char.hp.temp} temporanei)` : ''}`);
  L.push(`- CA: ${ac.ac}`);
  L.push(`- Iniziativa: ${initiativeBonus(char) >= 0 ? '+' : ''}${initiativeBonus(char)}`);
  L.push(`- Percezione passiva: ${passivePerception(char)}`);
  L.push(`- Bonus proficiency: ${proficiencyBonus(totalLevel(char)) >= 0 ? '+' : ''}${proficiencyBonus(totalLevel(char))}`);
  L.push(`- Velocità: ${speedOf(char, reg)} ft`);
  if (char.exhaustion > 0) L.push(`- Esaurimento: ${char.exhaustion}`);
  if (char.conditions?.length) L.push(`- Condizioni: ${char.conditions.join(', ')}`);
  const slots = Object.entries(char.spellSlots ?? {}).filter(([, s]) => s.total > 0)
    .map(([lv, s]) => `${lv}°: ${s.total - s.used}/${s.total}`).join(' · ');
  if (slots) L.push(`- Slot incantesimo: ${slots}`);
  L.push('');

  const spells = (char.spellsKnown ?? []).map((id) => reg.spells.get(id)).filter((s) => !!s);
  if (spells.length) {
    L.push('## Incantesimi', '');
    for (const s of spells) L.push(`- **${s!.name}** (${s!.level === 0 ? 'trucchetto' : `${s!.level}°`}${s!.school ? `, ${s!.school}` : ''})`);
    L.push('');
  }

  const inv = char.inventory ?? [];
  if (inv.length) {
    L.push('## Inventario', '');
    for (const it of inv) L.push(`- ${it.name}${it.quantity && it.quantity > 1 ? ` ×${it.quantity}` : ''}`);
    const c = char.currency ?? { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 };
    L.push('', `- Monete: ${c.pp} pp · ${c.gp} mo · ${c.ep} me · ${c.sp} ma · ${c.cp} mr`);
    L.push('');
  }

  if (char.notes?.trim()) { L.push('## Note', '', char.notes.trim(), ''); }
  const journal = char.journal ?? [];
  if (journal.length) {
    L.push('## Diario di sessione', '');
    for (const j of [...journal].reverse()) L.push(`- ${j.at.slice(0, 16).replace('T', ' ')} — ${j.text}`);
    L.push('');
  }
  L.push(`_Esportato da 5e Manager il ${new Date().toISOString().slice(0, 10)}_`);
  return L.join('\n');
}
