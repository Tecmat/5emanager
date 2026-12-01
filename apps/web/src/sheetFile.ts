import { migrateCharacter, validateCharacter, type Character } from '@dnd5e/core';

/**
 * Formato export singola scheda (".5esheet"): JSON con envelope versionato.
 * v1: { format: '5esheet', version: 1, app, exportedAt, character }.
 * L'import accetta anche una Character nuda (formato legacy) e la valida con
 * validateCharacter + la migra allo schema corrente.
 */
export const SHEET_FORMAT = '5esheet';
export const SHEET_VERSION = 1;
export const SHEET_APP = '5emanager';

export interface SheetFile {
  format: typeof SHEET_FORMAT;
  version: number;
  app: string;
  exportedAt: string;
  character: Character;
}

export function exportSheetFile(character: Character): string {
  const file: SheetFile = {
    format: SHEET_FORMAT,
    version: SHEET_VERSION,
    app: SHEET_APP,
    exportedAt: new Date().toISOString(),
    character,
  };
  return JSON.stringify(file, null, 2);
}

export interface ParseSheetResult {
  ok: boolean;
  errors: string[];
  character?: Character;
}

export function parseSheetFile(text: string): ParseSheetResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (e) {
    return { ok: false, errors: ['File non valido: non è JSON (' + (e as Error).message + ')'] };
  }
  if (typeof raw !== 'object' || raw === null) return { ok: false, errors: ['File non valido: non è un oggetto'] };
  let character: unknown = raw;
  const env = raw as { format?: unknown; version?: unknown; character?: unknown };
  if (env.format === SHEET_FORMAT) {
    if (typeof env.version !== 'number' || env.version > SHEET_VERSION) {
      return { ok: false, errors: [`Versione del file non supportata: ${String(env.version)} (max ${SHEET_VERSION})`] };
    }
    character = env.character;
  }
  const errors = validateCharacter(character);
  if (errors.length) return { ok: false, errors };
  // migra allo schema corrente (nuovi campi di default) e genera id nuovo se serve
  const migrated = migrateCharacter(character as Character);
  return { ok: true, errors: [], character: migrated };
}

/** scarica un testo come file (web) */
export function downloadText(filename: string, content: string, type = 'application/json'): void {
  const blob = new Blob([content], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
