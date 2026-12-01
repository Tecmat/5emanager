import {
  addCustomArmor,
  addCustomEnemy,
  addCustomSpell,
  addCustomWeapon,
  avgDice,
  type ArmorDef,
  type EnemyDef,
  type Registry,
  type SpellDef,
  type WeaponDef,
} from '@dnd5e/core';

/**
 * Import da altri tool:
 * - FightClub 5e XML (<compendium> con <item type="Weapon|Item|Spell">): arma/armatura/incantesimo custom
 * - CritterDB JSON (creatura: { name, ... }) -> nemico custom (statblock)
 * Tutto viene aggiunto al registro come contenuto custom (source: 'custom').
 */

export interface ToolImportResult {
  ok: boolean;
  added: string[];
  skipped: string[];
  errors: string[];
  warnings: string[];
}

const slug = (s: string) =>
  s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
// (la regex sopra rimuove i diacritici combinanti U+0300–U+036F dopo NFD)

const mk = (): ToolImportResult => ({ ok: true, added: [], skipped: [], errors: [], warnings: [] });

const push = (reg: Registry, r: ToolImportResult, res: { ok: boolean; errors: string[] }, kind: string, id: string) => {
  if (res.ok) r.added.push(`${kind}:${id}`);
  else if (res.errors.some((e) => e.includes('esiste già'))) r.skipped.push(`${kind}:${id}`);
  else r.errors.push(`${kind} '${id}': ${res.errors.join('; ')}`);
};

/** FightClub 5e: XML compendium. Estrae armi (Weapon), armature (Armor), incantesimi (Spell). */
export function parseFightClubXml(text: string, reg: Registry): ToolImportResult {
  const r = mk();
  let doc: Document;
  try {
    doc = new DOMParser().parseFromString(text, 'application/xml');
  } catch (e) {
    r.ok = false;
    r.errors.push('XML non valido: ' + (e as Error).message);
    return r;
  }
  if (doc.querySelector('parsererror')) {
    r.ok = false;
    r.errors.push('XML non valido (parsererror)');
    return r;
  }
  const items = [...doc.querySelectorAll('item')];
  if (!items.length) {
    r.ok = false;
    r.errors.push('Nessun <item> trovato: non sembra un compendium FightClub');
    return r;
  }
  for (const it of items) {
    const type = (it.getAttribute('type') ?? '').toLowerCase();
    const name = (it.querySelector('name')?.textContent ?? '').trim();
    if (!name) continue;
    const id = 'fc-' + slug(name);
    if (type === 'weapon') {
      const dmg = (it.querySelector('damage')?.textContent ?? '').trim();
      const dmgType = (it.querySelector('damageType')?.textContent ?? '').trim().toLowerCase();
      const props = [...it.querySelectorAll('property')].map((p) => p.textContent ?? '').join(',').toLowerCase();
      const w: WeaponDef = {
        id, name, category: /martial/.test(props) ? 'martial' : 'simple', type: /ranged|thrown/.test(props) ? 'ranged' : 'melee',
        damage: dmg && avgDice(dmg) !== null ? dmg : '1d6', damageType: dmgType || 'contundente',
        properties: props ? props.split(',').map((s) => s.trim()).filter(Boolean) : [],
        weight: Number(it.querySelector('weight')?.textContent) || 0,
        cost: { value: 0, unit: 'gp' }, source: 'custom',
      };
      push(reg, r, addCustomWeapon(reg, w), 'arma', id);
    } else if (type === 'armor') {
      const acText = (it.querySelector('ac')?.textContent ?? '').trim();
      const ac = Number(acText.replace(/[^0-9]/g, '')) || 10;
      const cat = (it.querySelector('type')?.textContent ?? '').toLowerCase();
      const a: ArmorDef = {
        id, name, category: (['light', 'medium', 'heavy', 'shield'].includes(cat) ? cat : 'light') as ArmorDef['category'],
        ac, weight: Number(it.querySelector('weight')?.textContent) || 0,
        cost: { value: 0, unit: 'gp' }, source: 'custom',
      };
      push(reg, r, addCustomArmor(reg, a), 'armatura', id);
    } else if (type === 'spell') {
      const levelText = (it.querySelector('level')?.textContent ?? '0').trim();
      const level = Math.max(0, Math.min(9, Number(levelText) || 0));
      const school = (it.querySelector('school')?.textContent ?? 'evocation').trim().toLowerCase();
      const dmg = (it.querySelector('damage')?.textContent ?? '').trim() || (it.querySelector('damagePart')?.textContent ?? '').trim();
      const s: SpellDef = {
        id, name, level, school: (['abjuration', 'conjuration', 'divination', 'enchantment', 'evocation', 'illusion', 'necromancy', 'transmutation'].includes(school) ? school : 'evocation') as SpellDef['school'],
        castingTime: (it.querySelector('time')?.textContent ?? '1 azione').trim(),
        range: (it.querySelector('range')?.textContent ?? '—').trim(),
        components: (it.querySelector('components')?.textContent ?? 'V').trim(),
        duration: (it.querySelector('duration')?.textContent ?? 'Istantanea').trim(),
        description: [...it.querySelectorAll('text')].map((t) => t.textContent ?? '').join('\n').trim().slice(0, 2000),
        damage: dmg && avgDice(dmg) !== null ? dmg : undefined,
        classes: [], source: 'custom',
      };
      push(reg, r, addCustomSpell(reg, s), 'incantesimo', id);
    }
    // altri tipi (Item generico, classe, mostro...) ignorati
  }
  if (!r.added.length && !r.errors.length) r.warnings.push('Nessun item riconosciuto (solo Weapon/Armor/Spell sono importati)');
  r.ok = r.errors.length === 0;
  return r;
}

/** CritterDB: JSON di una creatura (bestiario). Viene importata come nemico custom. */
export function parseCritterDbJson(text: string, reg: Registry): ToolImportResult & { enemy?: EnemyDef } {
  const r = mk() as ToolImportResult & { enemy?: EnemyDef };
  let obj: unknown;
  try {
    obj = JSON.parse(text);
  } catch (e) {
    r.ok = false;
    r.errors.push('JSON non valido: ' + (e as Error).message);
    return r;
  }
  // CritterDB esporta { name, ... } oppure un array di creature
  const c = (Array.isArray(obj) ? obj[0] : obj) as Record<string, unknown> | undefined;
  if (!c || typeof c !== 'object' || !c.name) {
    r.ok = false;
    r.errors.push('Formato non riconosciuto: manca il campo name (atteso JSON CritterDB di una creatura)');
    return r;
  }
  const name = String(c.name);
  const id = 'cd-' + slug(name);
  const num = (v: unknown, d = 10) => (Number.isFinite(Number(v)) ? Number(v) : d);
  const abilities = (c.abilities as Record<string, unknown> | undefined) ?? {};
  const hpRaw = c.hp ?? c.hitPoints;
  const hp = typeof hpRaw === 'object' && hpRaw !== null ? num((hpRaw as Record<string, unknown>).max ?? (hpRaw as Record<string, unknown>).value) : num(hpRaw, 10);
  const acRaw = c.ac ?? c.armorClass;
  const ac = typeof acRaw === 'object' && acRaw !== null ? num((acRaw as Record<string, unknown>).value ?? (acRaw as Record<string, unknown>).ac) : num(acRaw, 10);
  const attacks = (Array.isArray(c.attacks) ? c.attacks : []).map((a) => {
    const x = a as Record<string, unknown>;
    const dmg = String(x.damage ?? x.dice ?? '1d6');
    return { name: String(x.name ?? 'Attacco'), bonus: num(x.bonus ?? x.toHit, 0), dice: avgDice(dmg) !== null ? dmg : '1d6', type: x.damageType ? String(x.damageType) : undefined };
  }).filter((a) => a.name !== 'Attacco' || a.dice !== '1d6' || a.bonus !== 0);
  const e: EnemyDef = {
    id, name, hp, ac,
    speed: num(c.speed, 30),
    cr: c.cr ? String(c.cr) : (c.challengeRating ? String(c.challengeRating) : undefined),
    attacks: attacks.length ? attacks : [{ name: 'Attacco', bonus: 2, dice: '1d6' }],
    abilities: {
      str: num(abilities.str ?? abilities.strength), dex: num(abilities.dex ?? abilities.dexterity),
      con: num(abilities.con ?? abilities.constitution), int: num(abilities.int ?? abilities.intelligence),
      wis: num(abilities.wis ?? abilities.wisdom), cha: num(abilities.cha ?? abilities.charisma),
    },
    source: 'custom',
  };
  const res = addCustomEnemy(reg, e);
  push(reg, r, res, 'nemico', id);
  if (res.ok && res.value) r.enemy = res.value;
  r.ok = r.errors.length === 0;
  return r;
}
