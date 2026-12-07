// @vitest-environment jsdom
/**
 * Test v0.2.18-dev: segmento PF temporanei in HpBar + palette del rework v0.2.17.
 */
import { describe, expect, it } from 'vitest';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import HpBar from '../src/HpBar.js';
import { PALETTES } from '../src/uiSettings.js';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function renderHpBar(ui: React.ReactElement): HTMLElement {
  const el = document.createElement('div');
  document.body.appendChild(el);
  const root = createRoot(el);
  act(() => { root.render(ui); });
  return el;
}

describe('HpBar PF temporanei', () => {
  it('mostra il segmento temp oltre i PF attuali', () => {
    const el = renderHpBar(<HpBar current={10} max={20} temp={5} />);
    const temp = el.querySelector('.hpbar-temp') as HTMLElement | null;
    expect(temp).toBeTruthy();
    expect(temp!.style.width).toBe('25%'); // 5/20
    expect(el.querySelector('[role="progressbar"]')!.getAttribute('aria-label')).toContain('5 temporanei');
  });

  it('cappa il segmento al 100% della barra', () => {
    const el = renderHpBar(<HpBar current={18} max={20} temp={10} />);
    // current 90% + temp cappato a 10% (totale 100%)
    expect((el.querySelector('.hpbar-temp') as HTMLElement).style.width).toBe('10%');
  });

  it('senza temp non renderizza il segmento', () => {
    const el = renderHpBar(<HpBar current={10} max={20} />);
    expect(el.querySelector('.hpbar-temp')).toBeNull();
  });
});

describe('palette rework v0.2.17', () => {
  it('contiene le nuove palette complete con colori hex validi (dark e light)', () => {
    const ids = PALETTES.map((p) => p.id);
    for (const id of ['midnight', 'ember', 'verdant']) expect(ids).toContain(id);
    const hex = /^#[0-9a-f]{6}$/i;
    for (const p of PALETTES) {
      for (const v of ['dark', 'light'] as const) {
        for (const c of Object.values(p[v])) expect(c).toMatch(hex);
      }
    }
  });
});
