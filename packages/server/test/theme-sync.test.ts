import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

/**
 * theme.js (pagine statiche login/admin/setup/invite) rispecchia le PALETTES di
 * apps/web/src/uiSettings.ts: questo test fallisce se le due tabelle divergono.
 */

const ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)), '../../..');
const themeJs = readFileSync(resolve(ROOT, 'packages/server/public/theme.js'), 'utf8');
const uiTs = readFileSync(resolve(ROOT, 'apps/web/src/uiSettings.ts'), 'utf8');

interface Colors { bg: string; panel: string; panel2: string; border: string; text: string; muted: string; accent: string; accent2: string }

function loadThemePalettes(): Record<string, { dark: Colors; light: Colors }> {
  const win: Record<string, unknown> = { addEventListener() { /* noop */ } };
  const doc: Record<string, unknown> = { documentElement: { dataset: {}, style: { setProperty() { /* noop */ }, colorScheme: '' } } };
  const ls: Record<string, unknown> = { getItem: () => null };
  new Function('window', 'document', 'localStorage', themeJs)(win, doc, ls);
  return win.__DND5E_THEME_PALETTES as Record<string, { dark: Colors; light: Colors }>;
}

/** estrae le const ThemeColors (es. const TAVERN_DARK: ThemeColors = { ... }) da uiSettings.ts */
function constColors(name: string): Colors {
  const m = uiTs.match(new RegExp(`const ${name}: ThemeColors = \\{([^}]*)\\}`));
  expect(m, `const ${name} non trovata in uiSettings.ts`).toBeTruthy();
  const body = m![1];
  const get = (k: string) => (body.match(new RegExp(`${k}: '([^']+)'`)) ?? [])[1];
  return { bg: get('bg'), panel: get('panel'), panel2: get('panel2'), border: get('border'), text: get('text'), muted: get('muted'), accent: get('accent'), accent2: get('accent2') };
}

/** palette definite in uiSettings.ts: id -> { dark: Colors, light: Colors } */
function uiPalettes(): Record<string, { dark: Colors; light: Colors }> {
  const block = uiTs.slice(uiTs.indexOf('export const PALETTES'), uiTs.indexOf('];', uiTs.indexOf('export const PALETTES')));
  const out: Record<string, { dark: Colors; light: Colors }> = {};
  // voci con const: { id: 'tavern', ..., dark: TAVERN_DARK, light: PARCHMENT_LIGHT }
  for (const m of block.matchAll(/\{ id: '([a-z]+)',[\s\S]*?dark: (\w+), light: (\w+) \}/g)) {
    out[m[1]] = { dark: constColors(m[2]), light: constColors(m[3]) };
  }
  // voci accentOnly('forest', ..., { accent: .., accent2: .. }, { ... }): superfici = CLASSIC
  const classicDark = constColors('CLASSIC_DARK');
  const classicLight = constColors('CLASSIC_LIGHT');
  for (const m of block.matchAll(/accentOnly\('([a-z]+)',[\s\S]*?\{ accent: '([^']+)', accent2: '([^']+)' \}, \{ accent: '([^']+)', accent2: '([^']+)' \}\)/g)) {
    out[m[1]] = {
      dark: { ...classicDark, accent: m[2], accent2: m[3] },
      light: { ...classicLight, accent: m[4], accent2: m[5] },
    };
  }
  return out;
}

describe('theme.js (pagine statiche) sincronizzato con uiSettings.ts', () => {
  it('stessi id di palette', () => {
    const a = uiPalettes();
    const b = loadThemePalettes();
    expect(Object.keys(b).sort()).toEqual(Object.keys(a).sort());
  });

  it('stessi colori (superfici + accenti) per ogni palette, dark e light', () => {
    const a = uiPalettes();
    const b = loadThemePalettes();
    for (const id of Object.keys(a)) {
      for (const variant of ['dark', 'light'] as const) {
        expect(b[id][variant], `${id}.${variant}`).toEqual(a[id][variant]);
      }
    }
  });

  it('theme.js referenziato dalle pagine statiche e servito come path pubblico', () => {
    for (const page of ['login.html', 'admin.html', 'setup.html', 'invite.html']) {
      const html = readFileSync(resolve(ROOT, `packages/server/public/${page}`), 'utf8');
      expect(html, page).toContain('<script src="/theme.js"></script>');
    }
    const server = readFileSync(resolve(ROOT, 'packages/server/src/index.ts'), 'utf8');
    expect(server).toContain("path === '/theme.js'");
    expect(server).toContain("rawPath === '/theme.js'");
  });
});
