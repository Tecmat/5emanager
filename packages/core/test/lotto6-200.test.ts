import { describe, expect, it } from 'vitest';
import {
  batchPatchSpells,
  filterByTag,
  lintCustomContent,
  mergeCustomData,
  type Registry,
  type SpellDef,
} from '../src/index.js';
import { createSrdRegistry as mk } from '@dnd5e/data-srd';

const reg: Registry = mk();

const spell = (id: string, damage?: string, tags?: string[]): SpellDef => ({
  id, name: id, level: 3, school: 'evocation', castingTime: '1 azione', range: '20 metri',
  components: 'V, S', duration: 'Istantanea', description: '', damage, tags, source: 'custom',
});

describe('Backlog 200 — Lotto 6 (contenuti custom)', () => {
  it('154: lint — danno sopra la baseline SRD e CA insolita', () => {
    const warnings = lintCustomContent({ spells: [spell('boom', '20d6')], enemies: [{ id: 'e', name: 'Mostro', ac: 40 } as never] }, reg);
    expect(warnings.some((w) => w.includes('boom'))).toBe(true);
    expect(warnings.some((w) => w.includes('Mostro'))).toBe(true);
  });

  it('155: merge con conflitti (skip/keep/replace)', () => {
    const a = { spells: [spell('s1'), spell('s2')] };
    const b = { spells: [spell('s2'), spell('s3')] };
    const skip = mergeCustomData(a, b, 'skip');
    expect(skip.conflicts).toEqual(['spells:s2']);
    expect(skip.merged.spells!.map((s) => s.id).sort()).toEqual(['s1', 's2', 's3']);
    const rep = mergeCustomData({ spells: [{ ...spell('s2'), name: 'vecchio' }] }, b, 'replace');
    expect(rep.merged.spells!.find((s) => s.id === 's2')!.name).toBe('s2');
  });

  it('156: batch patch su più incantesimi', () => {
    const out = batchPatchSpells([spell('a'), spell('b'), spell('c')], ['a', 'c'], { school: 'necromancy' });
    expect(out.find((s) => s.id === 'a')!.school).toBe('necromancy');
    expect(out.find((s) => s.id === 'b')!.school).toBe('evocation');
    expect(out.find((s) => s.id === 'c')!.id).toBe('c'); // id non sovrascritto
  });

  it('158: filtro per tag', () => {
    const items = [spell('a', undefined, ['boss']), spell('b', undefined, ['minion']), spell('c')];
    expect(filterByTag(items, 'boss').map((s) => s.id)).toEqual(['a']);
    expect(filterByTag(items, '')).toHaveLength(3);
  });
});
