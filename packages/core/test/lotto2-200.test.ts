import { describe, expect, it } from 'vitest';
import {
  concentrationCheckOnDamage,
  createCharacter,
  longRest,
  missingMaterialComponents,
  shortRest,
  spellsByAction,
  upcastHint,
  type Character,
  type Registry,
} from '../src/index.js';
import { createSrdRegistry } from '@dnd5e/data-srd';

function makeWizard(reg: Registry): Character {
  const res = createCharacter({
    name: 'Meridia',
    raceId: 'human',
    subraceId: 'human-standard',
    classId: 'wizard',
    abilityScores: { str: 8, dex: 14, con: 12, int: 16, wis: 13, cha: 10 },
    skillChoices: ['arcana', 'history'],
  }, reg);
  if (!res.character) throw new Error('creazione fallita: ' + res.errors.join(', '));
  return res.character;
}

describe('Backlog 200 — Lotto 2 (incantesimi avanzati)', () => {
  const reg = createSrdRegistry();

  it('111: il riposo breve recupera gli slot di patto (chiavi > 9), il lungo tutti', () => {
    let c = makeWizard(reg);
    c = { ...c, spellSlots: { 1: { total: 2, used: 2 }, 11: { total: 2, used: 2 } } };
    const short = shortRest(c, reg, 0).character;
    expect(short.spellSlots[1].used).toBe(2); // slot normali NON ripristinati dal riposo breve
    expect(short.spellSlots[11].used).toBe(0); // slot di patto ripristinati
    const long = longRest(c, reg);
    expect(long.spellSlots[1].used).toBe(0);
    expect(long.spellSlots[11].used).toBe(0);
  });

  it('112: concentrationCheckOnDamage -> CD max(10, metà danni)', () => {
    let c = makeWizard(reg);
    expect(concentrationCheckOnDamage(c, 30)).toBeNull();
    c = { ...c, concentrationSpellId: 'haste' };
    expect(concentrationCheckOnDamage(c, 8)).toEqual({ spellId: 'haste', dc: 10 });
    expect(concentrationCheckOnDamage(c, 30)).toEqual({ spellId: 'haste', dc: 15 });
  });

  it('113: upcastHint mostra dadi extra e testo higherLevel', () => {
    const fireball = reg.spells.get('fireball')!;
    expect(upcastHint(fireball, 3)).toBeNull();
    const hint = upcastHint(fireball, 5)!;
    expect(hint).toContain('+2d6');
  });

  it('115/119: spellsByAction filtra per azione/reazione dal castingTime', () => {
    let c = makeWizard(reg);
    const shield = reg.spells.get('shield')!;
    c = { ...c, spellsKnown: ['shield', 'fireball'] };
    expect(spellsByAction(c, reg, 'reazione').map((s) => s.id)).toContain('shield');
    expect(spellsByAction(c, reg, 'reazione').map((s) => s.id)).not.toContain('fireball');
    expect(spellsByAction(c, reg, 'azione').map((s) => s.id)).toContain('fireball');
  });

  it('120: missingMaterialComponents elenca i componenti M assenti dall\'inventario', () => {
    let c = makeWizard(reg);
    const custom = { id: 'x', name: 'Rituale X', level: 1, school: 'divination' as const, castingTime: '10 minuti', range: 'tocco', components: 'V, M (una perla da 100 mo)', duration: 'Istantanea', description: '', source: 'custom' as const };
    expect(missingMaterialComponents(c, custom).length).toBeGreaterThan(0);
    c = { ...c, inventory: [{ id: 'p1', name: 'Perla (100 mo)', kind: 'treasure', quantity: 1, weight: 0, equipped: false, magic: false, attuned: false }] };
    expect(missingMaterialComponents(c, custom)).toHaveLength(0);
  });
});
