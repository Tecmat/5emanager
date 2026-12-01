import { carryingCapacity, currencyToCopper, totalTreasureGp, totalWeight, type Character } from '@dnd5e/core';

export const INV_HEADERS = ['Oggetto', 'Tipo', 'Qtà', 'Peso', 'Rarità', 'Valore (mo)', 'Cariche', 'Contenitore', 'Equip.', 'Slot', 'Magico', 'Sint.'];

/** righe dell'inventario (figli dopo i genitori, ordinate per nome) */
export function inventoryRows(char: Character): string[][] {
  const items = [...char.inventory].sort((a, b) => (a.containerId ? 1 : 0) - (b.containerId ? 1 : 0) || a.name.localeCompare(b.name, 'it'));
  return items.map((it) => [
    it.name + (it.refId ? ` (${it.refId})` : ''),
    it.kind,
    String(it.quantity),
    String(it.weight * it.quantity),
    it.rarity ?? '',
    it.valueGp ? String(it.valueGp * it.quantity) : '',
    it.charges ? `${it.charges.current}/${it.charges.max}` : '',
    it.containerId ? (char.inventory.find((x) => x.id === it.containerId)?.name ?? it.containerId) : '',
    it.equipped ? 'sì' : '',
    it.slot ?? '',
    it.magic ? 'sì' : '',
    it.attuned ? 'sì' : '',
  ]);
}

export function inventoryToMarkdown(char: Character): string {
  const w = totalWeight(char);
  const cap = carryingCapacity(char);
  const c = char.currency;
  const lines = [
    `# Inventario di ${char.name}`,
    '',
    `- Peso: ${w} / ${cap.normal} libbre (impedito ${cap.encumbered}, pesante ${cap.heavyLoad}, trascina ${cap.pushDrag})`,
    `- Monete: ${currencyToCopper(c)} rame totale — ${c.gp} mo, ${c.sp} ma, ${c.ep} me, ${c.cp} mr, ${c.pp} mp`,
    `- Tesoro totale: ${Math.round(totalTreasureGp(char) * 100) / 100} mo`,
    '',
    '| ' + INV_HEADERS.join(' | ') + ' |',
    '| ' + INV_HEADERS.map(() => '---').join(' | ') + ' |',
    ...inventoryRows(char).map((r) => '| ' + r.map((cell) => cell.replace(/\|/g, '\\|')).join(' | ') + ' |'),
    '',
  ];
  return lines.join('\n');
}

export function inventoryToCsv(char: Character): string {
  const esc = (s: string) => `"${s.replace(/"/g, '""')}"`;
  return [INV_HEADERS.map(esc).join(','), ...inventoryRows(char).map((r) => r.map(esc).join(','))].join('\n') + '\n';
}

/** download di un file di testo (web; su desktop Tauri si può collegare save_text_file) */
export function downloadText(filename: string, content: string, mime = 'text/plain'): void {
  const blob = new Blob([content], { type: `${mime};charset=utf-8` });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
