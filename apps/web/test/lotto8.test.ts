import { describe, expect, it, vi, beforeEach } from 'vitest';
import { createSrdRegistry } from '@dnd5e/data-srd';
import { createCharacter, type Character } from '@dnd5e/core';
import { SHEET_FORMAT, SHEET_VERSION, exportSheetFile, parseSheetFile } from '../src/sheetFile.js';
import { diffJson } from '../src/diff.js';
import { BACKUP_FORMAT, buildBackup, maybeAutoBackup, BACKUP_KEY } from '../src/backup.js';
import { parseCritterDbJson, parseFightClubXml } from '../src/importTools.js';
import { loadJSON, saveJSON } from '../src/storage.js';

vi.mock('../src/storage.js', () => {
  const mem = new Map<string, unknown>();
  return {
    loadJSON: async <T>(k: string) => (mem.has(k) ? (mem.get(k) as T) : undefined),
    saveJSON: async (k: string, v: unknown) => { mem.set(k, v); return true; },
    __mem: mem,
  };
});

function mkChar(reg: ReturnType<typeof createSrdRegistry>): Character {
  const r = createCharacter(
    { name: 'Test', raceId: 'human', classId: 'fighter', abilityScores: { str: 16, dex: 14, con: 15, int: 10, wis: 12, cha: 8 } },
    reg,
  );
  if (!r.character) throw new Error(r.errors.join(', '));
  return r.character;
}

describe('lotto 8: .5esheet versionato', () => {
  it('export/import roundtrip con envelope v1', () => {
    const reg = createSrdRegistry();
    const c = mkChar(reg);
    const file = JSON.parse(exportSheetFile(c));
    expect(file.format).toBe(SHEET_FORMAT);
    expect(file.version).toBe(SHEET_VERSION);
    expect(file.character.id).toBe(c.id);
    const r = parseSheetFile(exportSheetFile(c));
    expect(r.ok).toBe(true);
    expect(r.character?.name).toBe('Test');
    expect(r.character?.id).toBe(c.id);
  });

  it('accetta anche la Character nuda (legacy) e rifiuta versioni future', () => {
    const reg = createSrdRegistry();
    const c = mkChar(reg);
    const legacy = parseSheetFile(JSON.stringify(c));
    expect(legacy.ok).toBe(true);
    const future = parseSheetFile(JSON.stringify({ format: SHEET_FORMAT, version: 99, character: c }));
    expect(future.ok).toBe(false);
    expect(future.errors[0]).toMatch(/[Vv]ersione/);
  });

  it('rifiuta JSON rotto e schede con campi invalidi (validazione)', () => {
    expect(parseSheetFile('non json').ok).toBe(false);
    const bad = parseSheetFile(JSON.stringify({ format: SHEET_FORMAT, version: 1, character: { id: '', name: '' } }));
    expect(bad.ok).toBe(false);
    expect(bad.errors.length).toBeGreaterThan(3);
  });
});

describe('lotto 8: diffJson', () => {
  it('trova i campi cambiati con path leggibile', () => {
    const d = diffJson({ a: 1, b: { c: 2, d: 3 }, arr: [1, 2] }, { a: 1, b: { c: 2, d: 4 }, arr: [1, 5] });
    expect(d.map((x) => x.path).sort()).toEqual(['arr.1', 'b.d']);
    expect(d.find((x) => x.path === 'b.d')).toMatchObject({ from: '3', to: '4' });
  });

  it('oggetti identici -> nessun diff; campi aggiunti/rimossi segnalati', () => {
    expect(diffJson({ a: 1 }, { a: 1 })).toEqual([]);
    const d = diffJson({ a: 1 }, { a: 1, b: 'x' });
    expect(d).toEqual([{ path: 'b', from: '—', to: 'x' }]);
  });
});

describe('lotto 8: backup .5ebackup', () => {
  beforeEach(async () => {
    const { __mem } = await import('../src/storage.js') as unknown as { __mem: Map<string, unknown> };
    __mem.clear();
  });

  it('buildBackup ha il formato giusto', () => {
    const b = buildBackup([], { classes: [], subclasses: [], races: [], spells: [], weapons: [], armors: [], feats: [], fightingStyles: [], enemies: [] }, '2026-12-02T00:00:00.000Z');
    expect(b.format).toBe(BACKUP_FORMAT);
    expect(b.version).toBe(1);
    expect(b.exportedAt).toBe('2026-12-02T00:00:00.000Z');
  });

  it('maybeAutoBackup: primo backup subito, poi no prima di 7 giorni, poi di nuovo', async () => {
    const empty = { classes: [], subclasses: [], races: [], spells: [], weapons: [], armors: [], feats: [], fightingStyles: [], enemies: [] };
    const day0 = new Date('2026-12-02T10:00:00Z');
    expect(await maybeAutoBackup([], empty, { now: day0, download: false })).toBe(true);
    // stesso giorno: no
    expect(await maybeAutoBackup([], empty, { now: new Date('2026-12-02T18:00:00Z'), download: false })).toBe(false);
    // dopo 6 giorni: no
    expect(await maybeAutoBackup([], empty, { now: new Date('2026-12-08T09:59:00Z'), download: false })).toBe(false);
    // dopo 7 giorni: sì
    expect(await maybeAutoBackup([], empty, { now: new Date('2026-12-09T10:00:00Z'), download: false })).toBe(true);
    // ogniDays=0 disattiva
    expect(await maybeAutoBackup([], empty, { everyDays: 0, now: new Date('2026-12-20T10:00:00Z'), download: false })).toBe(false);
    // il timestamp resta salvato su storage
    const st = await loadJSON<{ lastBackupAt?: string }>(BACKUP_KEY);
    expect(st?.lastBackupAt).toBe('2026-12-09T10:00:00.000Z');
  });
});

describe('lotto 8: import da altri tool', () => {
  it('FightClub XML: arma + incantesimo entrano come custom', () => {
    const reg = createSrdRegistry();
    const xml = `<?xml version="1.0"?>
      <compendium>
        <item type="Weapon">
          <name>Spada Lunga del Destino</name>
          <type>Martial</type>
          <damage>1d10</damage>
          <damageType>taglio</damageType>
          <property>versatile</property>
          <weight>3</weight>
        </item>
        <item type="Spell">
          <name>Saetta Infuocata</name>
          <level>2</level>
          <school>Evocation</school>
          <time>1 azione</time>
          <range>36 m</range>
          <components>V, S</components>
          <duration>Istantanea</duration>
          <damage>4d6</damage>
          <text>Una saetta di fuoco.</text>
        </item>
        <item type="Item"><name>Pozione</name></item>
      </compendium>`;
    const r = parseFightClubXml(xml, reg);
    expect(r.ok).toBe(true);
    expect(r.added).toContain('arma:fc-spada-lunga-del-destino');
    expect(r.added).toContain('incantesimo:fc-saetta-infuocata');
    expect(reg.weapons.get('fc-spada-lunga-del-destino')?.damage).toBe('1d10');
    expect(reg.spells.get('fc-saetta-infuocata')?.level).toBe(2);
    expect(reg.spells.get('fc-saetta-infuocata')?.damage).toBe('4d6');
    // import di nuovo: saltati come duplicati
    const r2 = parseFightClubXml(xml, reg);
    expect(r2.added).toEqual([]);
    expect(r2.skipped.length).toBe(2);
  });

  it('FightClub: XML non valido -> errore', () => {
    const reg = createSrdRegistry();
    const r = parseFightClubXml('<compendium><item>', reg);
    expect(r.ok).toBe(false);
    expect(r.errors.length).toBeGreaterThan(0);
  });

  it('CritterDB JSON: creatura -> enemy custom con statblock', () => {
    const reg = createSrdRegistry();
    const json = JSON.stringify({
      name: 'Goblin Supreme',
      hp: { max: 21 },
      ac: { value: 15 },
      speed: 30,
      cr: '1/2',
      abilities: { str: 8, dex: 14, con: 10, int: 10, wis: 8, cha: 8 },
      attacks: [{ name: 'Scimitarra', toHit: 4, damage: '1d6+2', damageType: 'taglio' }],
    });
    const r = parseCritterDbJson(json, reg);
    expect(r.ok).toBe(true);
    expect(r.added).toContain('nemico:cd-goblin-supreme');
    expect(r.enemy?.hp).toBe(21);
    expect(r.enemy?.ac).toBe(15);
    expect(r.enemy?.attacks[0]).toMatchObject({ name: 'Scimitarra', bonus: 4, dice: '1d6+2' });
    expect(reg.enemies.get('cd-goblin-supreme')?.source).toBe('custom');
  });

  it('CritterDB: JSON senza name -> errore', () => {
    const reg = createSrdRegistry();
    const r = parseCritterDbJson('{"foo": 1}', reg);
    expect(r.ok).toBe(false);
    expect(r.errors[0]).toMatch(/name/);
  });
});
