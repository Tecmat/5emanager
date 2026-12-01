import type { Character, SrdData } from '@dnd5e/core';
import { loadJSON, saveJSON } from './storage.js';
import { downloadText } from './sheetFile.js';

/**
 * Backup automatico periodico in file `.5ebackup`: contiene tutte le schede e i
 * contenuti custom. Ogni BACKUP_EVERY_DAYS giorni (default 7) all'avvio dell'app
 * viene creato un nuovo backup: salvato su IndexedDB e scaricato come file.
 * Il timestamp dell'ultimo backup vive su IDB (chiave dnd5e.backup.v1).
 */
export const BACKUP_FORMAT = '5ebackup';
export const BACKUP_VERSION = 1;
export const BACKUP_KEY = 'dnd5e.backup.v1';
export const BACKUP_EVERY_DAYS = 7;

export interface BackupFile {
  format: typeof BACKUP_FORMAT;
  version: number;
  app: string;
  exportedAt: string;
  sheets: Character[];
  custom: SrdData;
}

export function buildBackup(sheets: Character[], custom: SrdData, at = new Date().toISOString()): BackupFile {
  return { format: BACKUP_FORMAT, version: BACKUP_VERSION, app: '5emanager', exportedAt: at, sheets, custom };
}

interface BackupState {
  lastBackupAt?: string;
}

/**
 * Crea un backup se sono passati almeno `everyDays` dall'ultimo. Ritorna true se
 * il backup è stato creato (e scaricato). `download` può essere disattivato (test).
 */
export async function maybeAutoBackup(
  sheets: Character[],
  custom: SrdData,
  opts: { everyDays?: number; now?: Date; download?: boolean } = {},
): Promise<boolean> {
  const everyDays = opts.everyDays ?? BACKUP_EVERY_DAYS;
  if (everyDays <= 0) return false;
  const now = opts.now ?? new Date();
  const state = (await loadJSON<BackupState>(BACKUP_KEY)) ?? {};
  if (state.lastBackupAt) {
    const last = new Date(state.lastBackupAt).getTime();
    if (Number.isFinite(last) && now.getTime() - last < everyDays * 24 * 60 * 60 * 1000) return false;
  }
  const backup = buildBackup(sheets, custom, now.toISOString());
  await saveJSON(BACKUP_KEY, { lastBackupAt: now.toISOString() });
  await saveJSON(`${BACKUP_KEY}.last`, backup);
  if (opts.download !== false) {
    downloadText(`5emanager-backup-${now.toISOString().slice(0, 10)}.5ebackup`, JSON.stringify(backup, null, 2));
  }
  return true;
}

/** backup manuale (pulsante in Panoramica): sempre creato e scaricato */
export async function manualBackup(sheets: Character[], custom: SrdData): Promise<void> {
  const now = new Date();
  const backup = buildBackup(sheets, custom, now.toISOString());
  await saveJSON(BACKUP_KEY, { lastBackupAt: now.toISOString() });
  await saveJSON(`${BACKUP_KEY}.last`, backup);
  downloadText(`5emanager-backup-${now.toISOString().slice(0, 10)}.5ebackup`, JSON.stringify(backup, null, 2));
}

/** ultimo backup automatico salvato (per mostrarne la data), se presente */
export async function lastBackupInfo(): Promise<{ at: string } | null> {
  const state = await loadJSON<BackupState>(BACKUP_KEY);
  return state?.lastBackupAt ? { at: state.lastBackupAt } : null;
}
