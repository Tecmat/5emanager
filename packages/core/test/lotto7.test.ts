import { describe, expect, it } from 'vitest';
import {
  addCustomBackground,
  addCustomSpell,
  applyCampaignAction,
  avgDice,
  createRegistry,
  DEFAULT_HOUSE_RULES,
  DEFAULT_STATS,
  ensureMap,
  exportCustomContent,
  exportPack,
  importPackData,
  PACK_FORMAT,
  PACK_VERSION,
  setMapSize,
  srdBaselineDamage,
  type Campaign,
  type CombatState,
} from '../src/index.js';
import { createSrdRegistry } from '@dnd5e/data-srd';

function mkCombat(): CombatState {
  return {
    combatants: [
      { id: 'a', name: 'A', hp: 10, maxHp: 10, initiative: 18, conditions: [], conditionRounds: {}, isPlayer: true, ac: 12, speed: 30, movement: 30, attacks: [], actionUsed: false, bonusUsed: false, reactionUsed: false },
    ],
    round: 1,
    turnIndex: 0,
    log: [],
  };
}

function camp(): Campaign {
  return {
    id: 'c1', name: 'Test', passwordHash: 'x',
    houseRules: { ...DEFAULT_HOUSE_RULES }, custom: {},
    players: [
      { id: 'm', name: 'Master', role: 'master' },
      { id: 'p1', name: 'Eroe', role: 'player' },
    ],
    characters: {},
    combat: mkCombat(),
    groupInventory: [],
    groupCurrency: { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 },
    notes: '', chat: [],
    stats: { ...DEFAULT_STATS },
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };
}

const mkSpell = (id: string, name = 'Dardo prova') => ({
  id, name, level: 1, school: 'evocation' as const, castingTime: '1 azione', range: '9 m',
  components: 'V, S', duration: 'Istantanea', description: 'prova', damage: '3d6',
  classes: ['wizard'], source: 'custom' as const,
});

describe('lotto 7: avgDice e baseline danno SRD', () => {
  it('avgDice calcola il valore atteso', () => {
    expect(avgDice('3d6+2')).toBeCloseTo(12.5);
    expect(avgDice('1d20')).toBeCloseTo(10.5);
    expect(avgDice('2d8-1')).toBeCloseTo(8);
    expect(avgDice('non un dado')).toBeNull();
    expect(avgDice('')).toBeNull();
  });

  it('srdBaselineDamage usa solo incantesimi SRD dañanti del livello dato', () => {
    const reg = createSrdRegistry();
    const b1 = srdBaselineDamage(reg, 1);
    expect(b1).not.toBeNull();
    expect(b1!).toBeGreaterThan(5);
    expect(b1!).toBeLessThan(16);
    // un livello senza incantesimi dañanti SRD -> null (es. 9 se non ne ha)
    const b9 = srdBaselineDamage(reg, 9);
    expect(b9 === null || b9 > 0).toBe(true);
    // i custom non influenzano la baseline
    addCustomSpell(reg, mkSpell('custom-boom', 'Bomba custom'));
    expect(srdBaselineDamage(reg, 1)).toBe(b1);
  });
});

describe('lotto 7: background custom', () => {
  it('addCustomBackground valida e registra, niente duplicati', () => {
    const reg = createRegistry();
    const r1 = addCustomBackground(reg, {
      id: 'bg-criminale', name: 'Criminale', skillProficiencies: ['stealth', 'deception'],
      languages: 1, feature: { name: 'Contatti', description: 'Hai un contatto nel giro criminale.' },
      source: 'custom',
    });
    expect(r1.ok).toBe(true);
    expect(reg.backgrounds.get('bg-criminale')?.source).toBe('custom');
    const r2 = addCustomBackground(reg, { id: 'bg-criminale', name: 'Duplicato', skillProficiencies: [], feature: { name: 'x', description: 'y' }, source: 'custom' });
    expect(r2.ok).toBe(false);
    expect(r2.errors[0]).toMatch(/esiste gi/);
    const bad = addCustomBackground(reg, { id: '', name: '', skillProficiencies: [], feature: { name: '', description: '' }, source: 'custom' });
    expect(bad.ok).toBe(false);
    expect(bad.errors.length).toBeGreaterThan(0);
  });
});

describe('lotto 7: pacchetto .5epack versionato', () => {
  it('exportPack produce envelope v1 con solo contenuti custom', () => {
    const reg = createSrdRegistry();
    addCustomSpell(reg, mkSpell('prova-1'));
    addCustomBackground(reg, { id: 'bg-x', name: 'BG X', skillProficiencies: ['stealth'], feature: { name: 'F', description: 'D' }, source: 'custom' });
    const pack = exportPack(reg);
    expect(pack.format).toBe(PACK_FORMAT);
    expect(pack.version).toBe(PACK_VERSION);
    expect(pack.data.spells.map((s) => s.id)).toEqual(['prova-1']);
    expect(pack.data.backgrounds?.map((b) => b.id)).toEqual(['bg-x']);
    // niente SRD dentro il pacchetto
    expect(pack.data.spells.every((s) => s.source === 'custom')).toBe(true);
  });

  it('roundtrip: importPackData aggiunge i custom a un registro fresco', () => {
    const reg1 = createSrdRegistry();
    addCustomSpell(reg1, mkSpell('prova-2', 'Dardo due'));
    addCustomBackground(reg1, { id: 'bg-y', name: 'BG Y', skillProficiencies: [], feature: { name: 'F', description: 'D' }, source: 'custom' });
    const pack = exportPack(reg1);

    const reg2 = createSrdRegistry();
    const r = importPackData(reg2, JSON.parse(JSON.stringify(pack)));
    expect(r.ok).toBe(true);
    expect(r.added).toBe(2);
    expect(r.errors).toEqual([]);
    expect(reg2.spells.get('prova-2')?.name).toBe('Dardo due');
    expect(reg2.spells.get('prova-2')?.source).toBe('custom');
    expect(reg2.backgrounds.get('bg-y')?.name).toBe('BG Y');
  });

  it('accetta anche il formato legacy (SrdData nudo) e salta i duplicati', () => {
    const reg1 = createSrdRegistry();
    addCustomSpell(reg1, mkSpell('prova-3'));
    const legacy = exportCustomContent(reg1); // SrdData nudo
    const reg2 = createSrdRegistry();
    const r1 = importPackData(reg2, JSON.parse(JSON.stringify(legacy)));
    expect(r1.ok).toBe(true);
    expect(r1.added).toBe(1);
    const r2 = importPackData(reg2, JSON.parse(JSON.stringify(legacy)));
    expect(r2.added).toBe(0);
    expect(r2.skipped).toContain('prova-3');
  });

  it('gli errori di validazione non bloccano il resto e vengono segnalati', () => {
    const reg = createSrdRegistry();
    const bad = { format: PACK_FORMAT, version: 1, data: { spells: [mkSpell('ok-1'), { id: '', name: '', level: 99 }], weapons: [], armors: [], enemies: [], feats: [], races: [], subclasses: [], classes: [] } };
    const r = importPackData(reg, bad);
    expect(r.ok).toBe(false);
    expect(r.added).toBe(1);
    expect(reg.spells.has('ok-1')).toBe(true);
    expect(r.errors.length).toBeGreaterThan(0);
  });

  it('rifiuta versioni future e input non oggetto', () => {
    const reg = createSrdRegistry();
    const r = importPackData(reg, { format: PACK_FORMAT, version: 99, data: {} });
    expect(r.ok).toBe(false);
    expect(r.errors[0]).toMatch(/[Vv]ersione/);
    expect(importPackData(reg, 'non-oggetto').ok).toBe(false);
    expect(importPackData(reg, null).ok).toBe(false);
  });
});

describe('lotto 7: setMapSize via azione campagna (preset dimensioni)', () => {
  it('solo il master ridimensiona e i token vengono riallineati entro i bordi', () => {
    const reg = createRegistry();
    let c = camp();
    const [ok, err] = applyCampaignAction(c, 'm', reg, { kind: 'setMapSize', cols: 20, rows: 20 });
    expect(err).toBeUndefined();
    expect(ok.combat!.map!.cols).toBe(20);
    expect(ok.combat!.map!.rows).toBe(20);
    // restringe sotto il minimo -> clamp a 4x4
    const [ok2] = applyCampaignAction(c, 'm', reg, { kind: 'setMapSize', cols: 1, rows: 2 });
    expect(ok2.combat!.map!.cols).toBe(4);
    expect(ok2.combat!.map!.rows).toBe(4);
    // i giocatori non possono
    const [, errP] = applyCampaignAction(c, 'p1', reg, { kind: 'setMapSize', cols: 30, rows: 30 });
    expect(errP).toMatch(/Solo il master/);
  });

  it('setMapSize riallinea i token fuori dai nuovi bordi', () => {
    let c = ensureMap(mkCombat());
    c = setMapSize(c, 20, 20);
    c.map!.tokens['a'] = { x: 19, y: 19 };
    c = setMapSize(c, 10, 10);
    expect(c.map!.tokens['a']).toEqual({ x: 9, y: 9 });
  });
});

describe('lotto 8: validateCharacter', () => {
  it('scheda valida -> nessun errore; scheda rotta -> errori puntuali', async () => {
    const { validateCharacter } = await import('../src/index.js');
    const { createCharacter } = await import('../src/index.js');
    const reg = createSrdRegistry();
    const r = createCharacter({ name: 'Ok', raceId: 'human', classId: 'fighter', abilityScores: { str: 16, dex: 14, con: 15, int: 10, wis: 12, cha: 8 } }, reg);
    expect(r.character).toBeTruthy();
    expect(validateCharacter(r.character)).toEqual([]);
    expect(validateCharacter(null).length).toBeGreaterThan(0);
    expect(validateCharacter({ id: 'x' }).length).toBeGreaterThan(5);
    const bad = { ...r.character!, classLevels: [{ classId: 'fighter', level: 99 }] };
    expect(validateCharacter(bad).some((e) => e.includes('level'))).toBe(true);
    const badAb = { ...r.character!, abilityScores: { ...r.character!.abilityScores, str: 99 } };
    expect(validateCharacter(badAb).some((e) => e.includes('str'))).toBe(true);
  });
});
