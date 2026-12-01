import { isValidDice } from '@dnd5e/core';

/**
 * Macro dei dadi salvate in locale: [{ name, expr }] (max 30).
 * Usate dal DiceRoller per tiri rapidi con un click.
 */
export interface DiceMacro {
  name: string;
  expr: string;
}

export const MACROS_KEY = 'dnd5e.macros.v1';
export const MACROS_MAX = 30;

export function loadMacros(): DiceMacro[] {
  try {
    const raw = localStorage.getItem(MACROS_KEY);
    if (!raw) return [];
    const list = JSON.parse(raw);
    if (!Array.isArray(list)) return [];
    // migra il vecchio formato string[] (solo espressione) a { name, expr }
    const norm = list.map((m) => (typeof m === 'string' ? { name: m, expr: m } : m));
    return norm
      .filter((m) => m && typeof m.name === 'string' && typeof m.expr === 'string' && isValidDice(m.expr))
      .map((m) => ({ name: m.name.slice(0, 40), expr: m.expr.slice(0, 60) }))
      .slice(0, MACROS_MAX);
  } catch { return []; }
}

export function saveMacros(list: DiceMacro[]): void {
  try { localStorage.setItem(MACROS_KEY, JSON.stringify(list.slice(0, MACROS_MAX))); } catch { /* quota */ }
}

export function addMacro(name: string, expr: string): DiceMacro[] {
  const e = expr.trim().slice(0, 60);
  if (!isValidDice(e)) return loadMacros();
  const n = (name.trim() || e).slice(0, 40);
  const next = [...loadMacros().filter((m) => m.name !== n), { name: n, expr: e }];
  saveMacros(next);
  return next;
}

export function removeMacro(name: string): DiceMacro[] {
  const next = loadMacros().filter((m) => m.name !== name);
  saveMacros(next);
  return next;
}
