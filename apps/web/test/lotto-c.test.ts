// @vitest-environment jsdom
/**
 * Lotto feature C: macro dadi nominate, export scheda Markdown, scala UI, barra PF.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { addMacro, loadMacros, MACROS_KEY, removeMacro, saveMacros } from '../src/macros.js';
import { sheetToMarkdown } from '../src/sheetMd.js';
import { hpColor, hpRatio } from '../src/hp.js';
import { applyUISettings, defaultUISettings, loadUISettings, updateUISettings, UI_KEY } from '../src/uiSettings.js';
import { createSrdRegistry } from '@dnd5e/data-srd';
import { migrateCharacter, type Character } from '@dnd5e/core';

beforeEach(() => {
  localStorage.clear();
  document.documentElement.removeAttribute('style');
});

describe('macro dadi nominate (macros.ts)', () => {
  it('migra il vecchio formato string[] a {name,expr} e valida con isValidDice', () => {
    localStorage.setItem(MACROS_KEY, JSON.stringify(['2d6+3', '1d20', 'non-un-dado']));
    const m = loadMacros();
    expect(m).toEqual([
      { name: '2d6+3', expr: '2d6+3' },
      { name: '1d20', expr: '1d20' },
    ]);
  });
  it('addMacro: nome default = expr,拒绝 espressioni non valide, cap 30; removeMacro', () => {
    expect(addMacro('', '1d20')).toEqual([{ name: '1d20', expr: '1d20' }]);
    expect(loadMacros()).toEqual([{ name: '1d20', expr: '1d20' }]);
    expect(addMacro('fuoco', '8d6')).toEqual([
      { name: '1d20', expr: '1d20' },
      { name: 'fuoco', expr: '8d6' },
    ]);
    // stessa nome -> sostituisce
    expect(addMacro('fuoco', '6d6')[1]).toEqual({ name: 'fuoco', expr: '6d6' });
    // expr non valida -> non aggiunge
    const before = loadMacros().length;
    expect(addMacro('x', 'ciao')).toHaveLength(before);
    // cap 30
    const many = Array.from({ length: 40 }, (_, i) => ({ name: `m${i}`, expr: '1d4' }));
    saveMacros(many);
    expect(loadMacros()).toHaveLength(30);
    // remove
    expect(removeMacro('1d20').map((m) => m.name)).not.toContain('1d20');
  });
});

describe('sheetToMarkdown', () => {
  it('produce un markdown con sezioni chiave (nome, classe, PF, CA, incantesimi, diario)', () => {
    const reg = createSrdRegistry();
    const raw = {
      id: 'c1', name: 'Aldric', raceId: 'human', xp: 300, inspiration: true,
      abilityScores: { str: 16, dex: 14, con: 12, int: 10, wis: 13, cha: 8 },
      classLevels: [{ classId: 'fighter', level: 1, hitDiceRolled: [8] }],
      hp: { current: 8, temp: 2 },
      spellsKnown: ['fireball'], inventory: [{ id: 'i1', name: 'Pozione', quantity: 2 }],
      currency: { cp: 5, sp: 0, ep: 0, gp: 3, pp: 0 },
      journal: [{ at: '2026-01-01T20:00:00.000Z', text: '+300 XP', kind: 'reward' }],
      notes: 'Nota di prova', conditions: [], exhaustion: 0,
      feats: [], features: [], fightingStyles: [], proficiency: { skills: [], expertise: [] }, spellSlots: {}, spellsPrepared: [],
      houseRules: { bypassSpellLimit: false, bypassAsiCap: false, bypassAttunementLimit: false, bypassXpCheck: false, bypassLevelCap: false, bypassPrereq: false },
    } as unknown as Character;
    const char = migrateCharacter(raw);
    const md = sheetToMarkdown(char, reg);
    expect(md).toContain('# Aldric');
    expect(md).toContain('Umano');
    expect(md).toContain('Guerriero 1');
    expect(md).toContain('Livello 1');
    expect(md).toContain('**STR** 16 (+3)');
    expect(md).toMatch(/PF: 8\/\d+ \(\+2 temporanei\)/);
    expect(md).toContain('CA:');
    expect(md).toContain('Palla di Fuoco');
    expect(md).toContain('Pozione ×2');
    expect(md).toContain('3 mo');
    expect(md).toContain('+300 XP');
    expect(md).toContain('Nota di prova');
  });
});

describe('scala UI (uiScale)', () => {
  it('default 1, clamp 0.85..1.25 in load, applyUISettings applica zoom su :root', () => {
    expect(defaultUISettings().uiScale).toBe(1);
    localStorage.setItem(UI_KEY, JSON.stringify({ ...defaultUISettings(), uiScale: 5 }));
    expect(loadUISettings().uiScale).toBe(1.25);
    localStorage.setItem(UI_KEY, JSON.stringify({ ...defaultUISettings(), uiScale: 0.1 }));
    expect(loadUISettings().uiScale).toBe(0.85);
    updateUISettings({ uiScale: 1.1 });
    expect(document.documentElement.style.zoom).toBe('1.1');
    expect(document.documentElement.dataset.uiScale).toBe('1.1');
    applyUISettings(loadUISettings());
    expect(document.documentElement.style.zoom).toBe('1.1');
  });
});

describe('barra PF (hp.ts)', () => {
  it('hpRatio clampa 0..1; hpColor verde->rosso', () => {
    expect(hpRatio(10, 10)).toBe(1);
    expect(hpRatio(0, 10)).toBe(0);
    expect(hpRatio(99, 10)).toBe(1);
    expect(hpRatio(5, 0)).toBe(1);
    expect(hpColor(1)).toBe('hsl(120, 65%, 45%)');
    expect(hpColor(0)).toBe('hsl(0, 65%, 45%)');
    expect(hpColor(0.5)).toBe('hsl(60, 65%, 45%)');
  });
});
