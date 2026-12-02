import type { AttackDef, Character } from '../types.js';
import type { Registry } from '../registry.js';
import { rollDice, type AdvantageMode } from './dice.js';
import { armorClass, attackBonus, carryingCapacity, modifierOf } from './derived.js';
import { conditionDef } from './conditions.js';
import { exhaustionEffects } from './exhaustion.js';
import { speedBonusFromEffects } from './effects.js';

export interface Combatant {
  id: string;
  name: string;
  hp: number;
  maxHp: number;
  initiative: number;
  conditions: string[];
  /** durate in round delle condizioni: id -> round rimanenti */
  conditionRounds: Record<string, number>;
  isPlayer: boolean;
  ac: number;
  /** incantesimo a concentrazione correntemente attivo (id) */
  concentrating?: string;
  speed: number;
  movement: number;
  attacks: AttackDef[];
  actionUsed: boolean;
  bonusUsed: boolean;
  reactionUsed: boolean;
  /** round di sorpresa: il combattente salta il primo turno e poi il flag si azzera */
  surprised?: boolean;
  /** disengage: niente attacchi di opportunità contro di lui nel turno */
  disengaged?: boolean;
  /** help: il prossimo tiro ha vantaggio (consumato da consumeHelp) */
  helpAdvantage?: boolean;
  /** copertura: half +2 CA, threeQuarters/total +5 CA (e TS Des) */
  cover?: 'none' | 'half' | 'threeQuarters' | 'total';
}

export type TemplateShape = 'cone' | 'sphere' | 'line' | 'cube';

/** area/zone mostrata sulla griglia durante il combattimento (misure in piedi, 5 ft = 1 cella) */
export interface CombatTemplate {
  shape: TemplateShape;
  /** lunghezza/raggio/lato in piedi a seconda della forma */
  sizeFt: number;
  /** larghezza della linea in piedi */
  widthFt?: number;
  /** combattente da cui origina il template */
  originId?: string;
  label?: string;
}

/** token sulla mappa tattica: cella (5 ft = 1 cella), angoli in alto a sinistra */
export interface MapToken {
  x: number;
  y: number;
  /** taglia in celle (1 = Medium, 2 = Large 2x2, 3 = Huge, 4 = Gargantuan) */
  size?: number;
}

/** mappa tattica del combattimento: griglia cols x rows, un token per combattente */
export interface TacticalMap {
  cols: number;
  rows: number;
  tokens: Record<string, MapToken>;
  /** fog of war: chiave "x,y" -> true se la cella è coperta (i giocatori non la vedono) */
  fog?: Record<string, true>;
  /** raggio di luce/visione per token: tokenId -> numero di celle */
  lights?: Record<string, number>;
  /** immagine di sfondo della mappa (URL o dataURL) */
  bgUrl?: string;
  /** passo della griglia in piedi (default 5); 0 = griglia nascosta */
  gridFt?: number;
  /** forma della griglia: quadrata (default) o esagonale */
  gridShape?: 'square' | 'hex';
  /** scala dello sfondo: ft per pixel (se impostato, la misura usa questa scala) */
  bgScaleFtPerPx?: number;
  /** auras/emanazioni: tokenId -> raggio in celle */
  auras?: Record<string, number>;
  /** colore delle linee di griglia (hex o var CSS) */
  gridColor?: string;
  /** token nascosti ai giocatori (il master li vede semitrasparenti) */
  hidden?: Record<string, true>;
  /** tratti di penna del master (punti in celle: "x,y;x,y") */
  strokes?: MapStroke[];
  /** ping recenti sulla mappa (celle) */
  pings?: MapPing[];
}

export interface MapStroke { id: string; points: string; color: string; by: string; at: string }
export interface MapPing { id: string; x: number; y: number; by: string; at: string; color?: string }

export const DEFAULT_MAP_COLS = 16;
export const DEFAULT_MAP_ROWS = 12;

export const fogKey = (x: number, y: number) => `${x},${y}`;

/** true se la cella (x,y) è coperta dalla nebbia */
export function fogAt(c: CombatState, x: number, y: number): boolean {
  return !!c.map?.fog?.[fogKey(x, y)];
}

/** copre/scopre la nebbia su un rettangolo di celle (inclusivo, clampato alla griglia) */
export function setFogRect(c: CombatState, x0: number, y0: number, x1: number, y1: number, on: boolean): CombatState {
  const m = ensureMap(c).map!;
  const fog = { ...(m.fog ?? {}) };
  const xa = Math.max(0, Math.min(x0, x1));
  const xb = Math.min(m.cols - 1, Math.max(x0, x1));
  const ya = Math.max(0, Math.min(y0, y1));
  const yb = Math.min(m.rows - 1, Math.max(y0, y1));
  for (let x = xa; x <= xb; x++) {
    for (let y = ya; y <= yb; y++) {
      const k = fogKey(x, y);
      if (on) fog[k] = true;
      else delete fog[k];
    }
  }
  return { ...c, map: { ...m, fog } };
}

/** rimuove tutta la nebbia */
export function clearFog(c: CombatState): CombatState {
  const m = ensureMap(c).map!;
  return { ...c, map: { ...m, fog: {} } };
}

/** imposta il raggio di luce di un token (0 = lo toglie); clamp 1..20 celle */
export function setLight(c: CombatState, tokenId: string, cells: number): CombatState {
  const m = ensureMap(c).map!;
  const lights = { ...(m.lights ?? {}) };
  const n = Math.round(cells);
  if (n > 0) lights[tokenId] = Math.max(1, Math.min(20, n));
  else delete lights[tokenId];
  return { ...c, map: { ...m, lights } };
}

/** un tiro registrato nello storico del combattimento (persistente per tutta la durata del combattimento) */
export interface CombatRoll {
  round: number;
  actor: string;
  target?: string;
  kind: 'attack' | 'damage' | 'initiative';
  expr: string;
  rolls: number[];
  total: number;
  hit?: boolean;
  crit?: boolean;
  at: string;
}

const MAX_ROLL_HISTORY = 200;

/** aggiunge un tiro allo storico (cap 200: i più vecchi vengono scartati) */
function pushRoll(state: CombatState, entry: CombatRoll): CombatState {
  const rollHistory = [...(state.rollHistory ?? []), entry];
  return { ...state, rollHistory: rollHistory.length > MAX_ROLL_HISTORY ? rollHistory.slice(-MAX_ROLL_HISTORY) : rollHistory };
}

export interface CombatState {
  combatants: Combatant[];
  round: number;
  turnIndex: number;
  log: string[];
  /** storico dei tiri (attacchi, danni, initiative) del combattimento */
  rollHistory?: CombatRoll[];
  /** template area correntemente mostrato (cono/sfera/linea/cubo) */
  template?: CombatTemplate;
  /** mappa tattica con i token dei combattenti (sincronizzata via state) */
  map?: TacticalMap;
  /** timer di turno (secondi) impostato dal master: se presente, il countdown parte da turnStartedAt ed è uguale per tutti */
  turnTimerSec?: number;
  /** istante (ISO) di inizio del turno corrente: con turnTimerSec dà il countdown sincronizzato */
  turnStartedAt?: string;
  /** preset vista mappa (zoom + centro) */
  mapView?: { zoom: number; cx: number; cy: number };
}

/** crea la mappa di default e mette i combattenti senza token in posizioni a griglia */
/**
 * misura su griglia tra due celle: conta le celle con il movimento "a re" (Chebyshev,
 * come si muove su una griglia 5e) e le traduce in piedi (1 cella = 5 ft).
 */
export function measureCells(ax: number, ay: number, bx: number, by: number): { cells: number; ft: number } {
  const cells = Math.max(Math.abs(bx - ax), Math.abs(by - ay));
  return { cells, ft: cells * 5 };
}

export function ensureMap(c: CombatState): CombatState {
  if (c.map) return c;
  const cols = DEFAULT_MAP_COLS;
  const rows = DEFAULT_MAP_ROWS;
  const tokens: Record<string, MapToken> = {};
  c.combatants.forEach((cb, i) => {
    tokens[cb.id] = { x: 1 + (i % 6), y: 1 + Math.floor(i / 6) };
  });
  return { ...c, map: { cols, rows, tokens } };
}

/** sposta un token (clamp ai bordi); crea la mappa se mancante */
export function moveToken(c: CombatState, id: string, x: number, y: number): CombatState {
  const withMap = ensureMap(c);
  const m = withMap.map!;
  const cx = Math.max(0, Math.min(m.cols - 1, Math.round(x)));
  const cy = Math.max(0, Math.min(m.rows - 1, Math.round(y)));
  return { ...withMap, map: { ...m, tokens: { ...m.tokens, [id]: { x: cx, y: cy } } } };
}

/** ridimensiona la griglia (clamp dei token dentro) */
export function setMapSize(c: CombatState, cols: number, rows: number): CombatState {
  const withMap = ensureMap(c);
  const m = withMap.map!;
  const nCols = Math.max(4, Math.min(40, Math.round(cols)));
  const nRows = Math.max(4, Math.min(30, Math.round(rows)));
  const tokens: Record<string, MapToken> = {};
  for (const [id, t] of Object.entries(m.tokens)) {
    tokens[id] = { x: Math.max(0, Math.min(nCols - 1, t.x)), y: Math.max(0, Math.min(nRows - 1, t.y)) };
  }
  return { ...withMap, map: { cols: nCols, rows: nRows, tokens } };
}

/** imposta/rimuove l'immagine di sfondo della mappa */
export function setMapBg(c: CombatState, url: string | null): CombatState {
  const m = ensureMap(c).map!;
  return { ...c, map: { ...m, bgUrl: url ?? undefined } };
}

/** passo griglia in ft (0 = spenta) e colore linee */
export function setMapGrid(c: CombatState, gridFt: number, color?: string): CombatState {
  const m = ensureMap(c).map!;
  return { ...c, map: { ...m, gridFt: Math.max(0, Math.round(gridFt)), gridColor: color ?? m.gridColor } };
}

/** nasconde/mostra un token ai giocatori (solo il master lo vede, semitrasparente) */
export function setTokenHidden(c: CombatState, tokenId: string, hidden: boolean): CombatState {
  const m = ensureMap(c).map!;
  const h = { ...(m.hidden ?? {}) };
  if (hidden) h[tokenId] = true;
  else delete h[tokenId];
  return { ...c, map: { ...m, hidden: h } };
}

/** aggiunge un tratto di penna (punti in celle "x,y;x,y"), max 100 */
export function addStroke(c: CombatState, points: string, color: string, by: string): CombatState {
  const m = ensureMap(c).map!;
  const stroke: MapStroke = { id: `s-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, points, color, by, at: new Date().toISOString() };
  return { ...c, map: { ...m, strokes: [...(m.strokes ?? []), stroke].slice(-100) } };
}

export function clearStrokes(c: CombatState): CombatState {
  const m = ensureMap(c).map!;
  return { ...c, map: { ...m, strokes: [] } };
}

/** ping sulla mappa (cella x,y), max 20 (i client ignorano quelli più vecchi di 4 s) */
export function addPing(c: CombatState, x: number, y: number, by: string): CombatState {
  const m = ensureMap(c).map!;
  const ping: MapPing = { id: `p-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, x, y, by, at: new Date().toISOString() };
  return { ...c, map: { ...m, pings: [...(m.pings ?? []), ping].slice(-20) } };
}

/** riordino manuale dell'ordine di turno (indici nella lista combatants) */
export function reorderCombatants(c: CombatState, from: number, to: number): CombatState {
  const arr = [...c.combatants];
  if (from < 0 || from >= arr.length || to < 0 || to >= arr.length || from === to) return c;
  const [x] = arr.splice(from, 1);
  arr.splice(to, 0, x);
  return { ...c, combatants: arr };
}

const DEFAULT_SPEED = 30;

export function startCombat(char: Character, reg?: Registry): CombatState {
  const ac = reg ? armorClass(char, reg).ac : 10;
  const speed = speedOf(char, reg);
  const attacks: AttackDef[] = [];
  if (reg) {
    for (const item of char.inventory) {
      if (!item.equipped || item.kind !== 'weapon' || !item.refId) continue;
      const w = reg.weapons.get(item.refId);
      if (!w) continue;
      const ab = attackBonus(char, w);
      attacks.push({ name: w.name, bonus: ab.bonus, dice: w.damage, type: w.damageType });
    }
  }
  const player: Combatant = {
    id: char.id,
    name: char.name,
    hp: char.hp.current,
    maxHp: char.hp.current,
    initiative: (rollDice('1d20')?.total ?? 10) + modifierOf(char, 'dex'),
    conditions: [...char.conditions],
    conditionRounds: {},
    isPlayer: true,
    ac,
    concentrating: char.concentrationSpellId,
    speed,
    movement: speed,
    attacks,
    actionUsed: false,
    bonusUsed: false,
    reactionUsed: false,
  };
  return ensureMap({ combatants: [player], round: 1, turnIndex: 0, turnStartedAt: new Date().toISOString(), log: [`⚔️ Combattimento iniziato! ${char.name} entra con CA ${ac}.`] });
}

/** combattimento con tutta la party: un combattente per personaggio */
export function startPartyCombat(chars: Character[], reg: Registry): CombatState {
  const combatants: Combatant[] = chars.map((char) => {
    const ac = armorClass(char, reg).ac;
    const speed = speedOf(char, reg);
    const attacks: AttackDef[] = [];
    for (const item of char.inventory) {
      if (!item.equipped || item.kind !== 'weapon' || !item.refId) continue;
      const w = reg.weapons.get(item.refId);
      if (w) attacks.push({ name: w.name, bonus: attackBonus(char, w).bonus, dice: w.damage, type: w.damageType });
    }
    return {
      id: char.id,
      name: char.name,
      hp: char.hp.current,
      maxHp: char.hp.current,
      initiative: (rollDice('1d20')?.total ?? 10) + modifierOf(char, 'dex'),
      conditions: [...char.conditions],
      conditionRounds: {},
      isPlayer: true,
      ac,
      concentrating: char.concentrationSpellId,
      speed,
      movement: speed,
      attacks,
      actionUsed: false,
      bonusUsed: false,
      reactionUsed: false,
    };
  });
  const base: CombatState = {
    combatants: sortByInitiative(combatants),
    round: 1,
    turnIndex: 0,
    turnStartedAt: new Date().toISOString(),
    log: [`⚔️ Combattimento iniziato con ${combatants.length} PG!`],
  };
  return ensureMap(base);
}

let seq = 0;

function baseCombatant(input: { name: string; hp: number; initiative?: number; ac?: number; speed?: number; attacks?: AttackDef[]; isPlayer?: boolean }): Combatant {
  const speed = input.speed ?? DEFAULT_SPEED;
  return {
    id: input.isPlayer ? input.name : `npc-${Date.now()}-${seq++}`,
    name: input.name,
    hp: input.hp,
    maxHp: input.hp,
    initiative: input.initiative ?? rollDice('1d20')?.total ?? 10,
    conditions: [],
    conditionRounds: {},
    isPlayer: input.isPlayer ?? false,
    ac: input.ac ?? 10,
    speed,
    movement: speed,
    attacks: input.attacks ?? [],
    actionUsed: false,
    bonusUsed: false,
    reactionUsed: false,
  };
}

export function addCombatant(state: CombatState, input: { name: string; hp: number; initiative?: number; ac?: number; speed?: number; attacks?: AttackDef[] }): CombatState {
  const c = baseCombatant(input);
  let next: CombatState = { ...state, combatants: sortByInitiative([...state.combatants, c]), log: [...state.log, `➕ ${c.name} entra (init ${c.initiative}, CA ${c.ac}, PF ${c.hp}).`] };
  if (next.map) {
    // token in una cella libera (angolo in alto a destra della griglia)
    const m = next.map;
    let x = m.cols - 2, y = 1;
    const free = new Set<string>();
    for (let yy = 0; yy < m.rows; yy++) for (let xx = 0; xx < m.cols; xx++) free.add(xx + ',' + yy);
    for (const t of Object.values(m.tokens)) free.delete(t.x + ',' + t.y);
    outer: for (let yy = 1; yy < m.rows - 1; yy++) for (let xx = m.cols - 2; xx >= 0; xx--) {
      if (free.has(xx + ',' + yy)) { x = xx; y = yy; break outer; }
    }
    next = { ...next, map: { ...m, tokens: { ...m.tokens, [c.id]: { x, y } } } };
  }
  return next;
}

/** aggiunge `count` nemici da uno statblock del registry */
export function addEnemy(state: CombatState, reg: Registry, enemyId: string, count = 1): CombatState {
  const enemy = reg.enemies.get(enemyId);
  if (!enemy) return state;
  let next = state;
  for (let i = 0; i < count; i++) {
    const suffix = count > 1 ? ` ${i + 1}` : '';
    next = addCombatant(next, {
      name: enemy.name + suffix,
      hp: enemy.hp,
      ac: enemy.ac,
      speed: enemy.speed,
      attacks: enemy.attacks,
    });
  }
  return next;
}

export function removeCombatant(state: CombatState, id: string): CombatState {
  const c = state.combatants.find((x) => x.id === id);
  const combatants = state.combatants.filter((x) => x.id !== id);
  return {
    ...state,
    combatants,
    map: state.map ? { ...state.map, tokens: Object.fromEntries(Object.entries(state.map.tokens).filter(([k]) => k !== id)) } : undefined,
    turnIndex: Math.min(state.turnIndex, Math.max(0, combatants.length - 1)),
    log: [...state.log, `✕ ${c?.name ?? id} esce dal combattimento.`],
  };
}

function sortByInitiative(list: Combatant[]): Combatant[] {
  return [...list].sort((a, b) => b.initiative - a.initiative);
}

export function rerollInitiatives(state: CombatState): CombatState {
  const at = new Date().toISOString();
  let next: CombatState = { ...state, turnIndex: 0, log: [...state.log, '🎲 Initiative rilanciate.'] };
  const combatants = sortByInitiative(
    state.combatants.map((c) => {
      const total = rollDice('1d20')?.total ?? 10;
      next = pushRoll(next, { round: state.round, actor: c.name, kind: 'initiative', expr: '1d20', rolls: [total], total, at });
      return { ...c, initiative: total };
    }),
  );
  return { ...next, combatants };
}

/**
 * Avanza al turno successivo: resetta l'economia d'azione del nuovo combattente
 * e decrementa le durate delle sue condizioni (a inizio turno).
 */
export function nextTurn(state: CombatState): CombatState {
  if (state.combatants.length === 0) return state;
  let turnIndex = state.turnIndex + 1;
  let round = state.round;
  if (turnIndex >= state.combatants.length) {
    turnIndex = 0;
    round += 1;
  }
  let log = [...state.log];
  const combatants = state.combatants.map((c, i) => {
    if (i !== turnIndex) return c;
    const conditionRounds: Record<string, number> = {};
    const kept: string[] = [];
    for (const cond of c.conditions) {
      const left = (c.conditionRounds[cond] ?? 1) - 1;
      if (left > 0) {
        conditionRounds[cond] = left;
        kept.push(cond);
        log.push(`⏳ ${c.name}: ${cond} (${left} round rimanenti).`);
      } else {
        log.push(`✅ ${c.name}: fine di ${cond}.`);
      }
    }
    return { ...c, actionUsed: false, bonusUsed: false, reactionUsed: false, movement: c.speed, conditions: kept, conditionRounds };
  });
  const cur = combatants[turnIndex];
  if (cur?.surprised) {
    log.push(`😵 ${cur.name} è colto di sorpresa e perde il turno.`);
    combatants[turnIndex] = { ...cur, surprised: false };
  }
  if (cur) log.push(`▶️ Round ${round} — turno di ${cur.name} (CA ${cur.ac + coverAcBonus(cur.cover)}, PF ${cur.hp}/${cur.maxHp}).`);
  return { ...state, combatants, turnIndex, round, log, turnStartedAt: new Date().toISOString() };
}

/**
 * Imposta il timer di turno condiviso (solo il master, via azione setTurnTimer):
 * 0 disattiva il timer (torna a quello locale). Ritorna lo stato con turnTimerSec aggiornato.
 */
export function setTurnTimer(state: CombatState, seconds: number): CombatState {
  const sec = Math.max(0, Math.min(3600, Math.round(seconds)));
  const next = { ...state };
  if (sec <= 0) delete next.turnTimerSec;
  else next.turnTimerSec = sec;
  next.turnStartedAt = new Date().toISOString();
  return next;
}

export function currentCombatant(state: CombatState): Combatant | undefined {
  return state.combatants[state.turnIndex];
}

export function damageCombatant(state: CombatState, id: string, amount: number): CombatState {
  const log = [...state.log];
  const combatants = state.combatants.map((c) => {
    if (c.id !== id) return c;
    const hp = Math.max(0, c.hp - amount);
    log.push(`💥 ${c.name} subisce ${amount} danni (${hp}/${c.maxHp} PF).`);
    if (c.concentrating && amount > 0) {
      const dc = Math.max(10, Math.floor(amount / 2));
      log.push(`🎯 ${c.name} deve superare un tiro salvezza di Costituzione CD ${dc} per mantenere la concentrazione su ${c.concentrating}.`);
    }
    return { ...c, hp };
  });
  return { ...state, combatants, log };
}

/** piazza un template area (cono/sfera/linea/cubo) sul campo di battaglia */
export function setTemplate(state: CombatState, t: CombatTemplate): CombatState {
  const shapeIt: Record<TemplateShape, string> = { cone: 'cono', sphere: 'sfera', line: 'linea', cube: 'cubo' };
  const label = t.label ?? `${shapeIt[t.shape]} ${t.sizeFt} ft`;
  return { ...state, template: { ...t, label }, log: [...state.log, `📐 Template: ${label}${t.originId ? ` (da ${state.combatants.find((c) => c.id === t.originId)?.name ?? t.originId})` : ''}.`] };
}

export function clearTemplate(state: CombatState): CombatState {
  if (!state.template) return state;
  return { ...state, template: undefined, log: [...state.log, '📐 Template rimosso.'] };
}

export function healCombatant(state: CombatState, id: string, amount: number): CombatState {
  const log = [...state.log];
  const combatants = state.combatants.map((c) => {
    if (c.id !== id) return c;
    const hp = Math.min(c.maxHp, c.hp + amount);
    log.push(`💚 ${c.name} recupera ${amount} PF (${hp}/${c.maxHp}).`);
    return { ...c, hp };
  });
  return { ...state, combatants, log };
}

export function setCombatantCondition(state: CombatState, id: string, conditionId: string, on: boolean, rounds = 1): CombatState {
  const log = [...state.log];
  const combatants = state.combatants.map((c) => {
    if (c.id !== id) return c;
    let conditions: string[];
    const conditionRounds = { ...c.conditionRounds };
    if (on) {
      conditions = [...new Set([...c.conditions, conditionId])];
      conditionRounds[conditionId] = rounds;
      log.push(`🩸 ${c.name}: ${conditionId} (${rounds} round).`);
    } else {
      conditions = c.conditions.filter((x) => x !== conditionId);
      delete conditionRounds[conditionId];
      log.push(`✨ ${c.name}: guarisce da ${conditionId}.`);
    }
    return { ...c, conditions, conditionRounds };
  });
  return { ...state, combatants, log };
}

export function syncPlayerHp(state: CombatState, char: Character, reg?: Registry): CombatState {
  const ac = reg ? armorClass(char, reg).ac : undefined;
  return {
    ...state,
    combatants: state.combatants.map((c) => {
      if (!c.isPlayer) return c;
      const speed = speedOf(char, reg ?? undefined) || c.speed;
      const attacks: AttackDef[] = [];
      if (reg) {
        for (const item of char.inventory) {
          if (!item.equipped || item.kind !== 'weapon' || !item.refId) continue;
          const w = reg.weapons.get(item.refId);
          if (w) attacks.push({ name: w.name, bonus: attackBonus(char, w).bonus, dice: w.damage, type: w.damageType });
        }
      }
      return { ...c, hp: char.hp.current, conditions: [...char.conditions], concentrating: char.concentrationSpellId, ...(ac !== undefined ? { ac } : {}), speed, attacks };
    }),
  };
}

// --- economia d'azione ---

export function useAction(state: CombatState, id: string): CombatState {
  return { ...state, combatants: state.combatants.map((c) => (c.id === id ? { ...c, actionUsed: true } : c)) };
}
export function useBonus(state: CombatState, id: string): CombatState {
  return { ...state, combatants: state.combatants.map((c) => (c.id === id ? { ...c, bonusUsed: true } : c)) };
}
export function useReaction(state: CombatState, id: string): CombatState {
  return { ...state, combatants: state.combatants.map((c) => (c.id === id ? { ...c, reactionUsed: true } : c)) };
}

/** spende movimento (in piedi); non va sotto zero */
export function moveCombatant(state: CombatState, id: string, amount: number): CombatState {
  const log = [...state.log];
  const combatants = state.combatants.map((c) => {
    if (c.id !== id) return c;
    const movement = Math.max(0, c.movement - amount);
    log.push(`🏃 ${c.name} si muove di ${c.movement - movement} (restano ${movement}).`);
    return { ...c, movement };
  });
  return { ...state, combatants, log };
}

export interface AttackOutcome {
  hit: boolean;
  crit: boolean;
  roll: number;
  total: number;
  damage: number;
  damageRolls: number[];
}

export interface AttackMods {
  advantage?: boolean;
  disadvantage?: boolean;
  /** dadi danno extra dagli effetti (es. "1d6" fuoco) */
  extraDamageDice?: string[];
}

/** attacco con tiro automatico: d20 + bonus contro la CA del bersaglio; 20 = critico (dadi raddoppiati) */
/** dadi al valore massimo (per il crítico con house-rule danno massimo) */
function maxRolls(expr: string): number[] | null {
  const m = expr.match(/(\d+)\s*d\s*(\d+)/i);
  if (!m) return null;
  return Array.from({ length: Number(m[1]) }, () => Number(m[2]));
}

export function resolveAttack(attacker: Combatant, target: Combatant, attack: AttackDef, mode: AdvantageMode = 'none', extraDice: string[] = [], opts?: { critMaxDamage?: boolean }): AttackOutcome {
  const roll = rollDice('1d20', mode)!;
  const crit = roll.rolls[0] === 20;
  const total = roll.total + attack.bonus;
  const hit = crit || total >= target.ac;
  let damage = 0;
  let damageRolls: number[] = [];
  if (hit) {
    const times = crit ? 2 : 1;
    const dmg = rollDice(attack.dice);
    if (dmg) {
      // 192: crítico con danno massimo dei dadi (house-rule) invece del doppio tiro
      const maxed = crit && opts?.critMaxDamage ? maxRolls(attack.dice) : null;
      damageRolls = maxed ?? dmg.rolls.map((r) => r * times);
      damage = damageRolls.reduce((a, b) => a + b, 0) + dmg.mod;
    }
    for (const extra of extraDice) {
      const ex = rollDice(extra);
      if (ex) {
        const exMaxed = crit && opts?.critMaxDamage ? maxRolls(extra) : null;
        const exRolls = exMaxed ?? ex.rolls.map((r) => r * times);
        damageRolls.push(...exRolls);
        damage += exRolls.reduce((a, b) => a + b, 0) + ex.mod;
      }
    }
  }
  return { hit, crit, roll: roll.total, total, damage, damageRolls };
}

export function attack(state: CombatState, attackerId: string, targetId: string, attackIndex = 0, mods?: AttackMods): CombatState {
  const attacker = state.combatants.find((c) => c.id === attackerId);
  const target = state.combatants.find((c) => c.id === targetId);
  if (!attacker || !target) return state;
  const atk = attacker.attacks[attackIndex] ?? attacker.attacks[0];
  if (!atk) return { ...state, log: [...state.log, `⚠️ ${attacker.name} non ha attacchi disponibili.`] };
  // svantaggio da condizioni dell'attaccante + mod del chiamante
  const condDisadvantage = attacker.conditions.some((c) => conditionDef(c)?.imposesDisadvantage);
  const mode: AdvantageMode = mods?.disadvantage || condDisadvantage ? 'disadvantage' : mods?.advantage ? 'advantage' : 'none';
  const outcome = resolveAttack(attacker, target, atk, mode, mods?.extraDamageDice ?? []);
  let log = [...state.log];
  let combatants = state.combatants;
  if (outcome.hit) {
    log.push(`🗡️ ${attacker.name} colpisce ${target.name} con ${atk.name}: d20=${outcome.roll} +${atk.bonus} = ${outcome.total} vs CA ${target.ac}${outcome.crit ? ' — CRITICO!' : ''} → ${outcome.damage} danni (${outcome.damageRolls.join('+')}${outcome.damage > 0 ? '' : ''}).`);
    combatants = combatants.map((c) => (c.id === targetId ? { ...c, hp: Math.max(0, c.hp - outcome.damage) } : c));
    if (combatants.find((c) => c.id === targetId)!.hp <= 0) log.push(`💀 ${target.name} cade a 0 PF!`);
  } else {
    log.push(`🗡️ ${attacker.name} attacca ${target.name} con ${atk.name}: d20=${outcome.roll} +${atk.bonus} = ${outcome.total} vs CA ${target.ac} — mancato.`);
  }
  combatants = combatants.map((c) => (c.id === attackerId ? { ...c, actionUsed: true } : c));
  let next: CombatState = { ...state, combatants, log };
  const at = new Date().toISOString();
  const atkExpr = `d20${atk.bonus >= 0 ? '+' : ''}${atk.bonus}${mode !== 'none' ? ` (${mode === 'advantage' ? 'vantaggio' : 'svantaggio'})` : ''}`;
  next = pushRoll(next, { round: state.round, actor: attacker.name, target: target.name, kind: 'attack', expr: atkExpr, rolls: [outcome.roll], total: outcome.total, hit: outcome.hit, crit: outcome.crit, at });
  if (outcome.hit && outcome.damage > 0) {
    const dmgExpr = [atk.dice, ...(mods?.extraDamageDice ?? [])].join('+');
    next = pushRoll(next, { round: state.round, actor: attacker.name, target: target.name, kind: 'damage', expr: dmgExpr, rolls: outcome.damageRolls, total: outcome.damage, at });
  }
  return next;
}

/** velocità effettiva: razza + bonus effetti, dimezzata a esaurimento 2, 0 a esaurimento 5 */
export function speedOf(char: Character, reg?: Registry): number {
  const base = reg?.races.get(char.raceId)?.speed ?? DEFAULT_SPEED;
  const fx = exhaustionEffects(char);
  if (fx.speedZero) return 0;
  let speed = base + (reg ? speedBonusFromEffects(char, reg) : 0);
  if (fx.speedHalved) speed = Math.floor(speed / 2);
  return Math.max(0, speed);
}

export { carryingCapacity };

/** 122: numero di attacchi dal bonus di attacco base (5e: +1 a BAB 5/11/17) */
export function attackCount(bab: number): number {
  return 1 + [5, 11, 17].filter((t) => bab >= t).length;
}

/** 123: bonus CA dalla copertura */
export function coverAcBonus(cover?: 'none' | 'half' | 'threeQuarters' | 'total'): number {
  if (cover === 'half') return 2;
  if (cover === 'threeQuarters' || cover === 'total') return 5;
  return 0;
}

/** 124: marca i combattenti colti di sorpresa (saltano il primo turno) */
export function markSurprised(state: CombatState, ids: string[]): CombatState {
  const log = [...state.log, `😵 Sorpresa: ${ids.join(', ')} saltano il primo turno.`];
  return {
    ...state,
    combatants: state.combatants.map((c) => (ids.includes(c.id) ? { ...c, surprised: true } : c)),
    log,
  };
}

/** 129: disengage on/off (niente attacchi di opportunità contro il combattente) */
export function setDisengaged(state: CombatState, id: string, on: boolean): CombatState {
  return {
    ...state,
    combatants: state.combatants.map((c) => (c.id === id ? { ...c, disengaged: on } : c)),
    log: [...state.log, on ? `🏃 ${state.combatants.find((c) => c.id === id)?.name ?? id} si disimpegna (niente attacchi di opportunità).` : `⚔️ ${state.combatants.find((c) => c.id === id)?.name ?? id} si è riavvicinato.`],
  };
}

/** 127: azione "aiutare": il prossimo tiro del bersaglio ha vantaggio */
export function grantHelp(state: CombatState, targetId: string): CombatState {
  return {
    ...state,
    combatants: state.combatants.map((c) => (c.id === targetId ? { ...c, helpAdvantage: true } : c)),
    log: [...state.log, `🤝 ${state.combatants.find((c) => c.id === targetId)?.name ?? targetId} riceve vantaggio al prossimo tiro (azione "aiutare").`],
  };
}

/** consuma il vantaggio concesso con "aiutare" (da chiamare quando si tira) */
export function consumeHelp(state: CombatState, id: string): CombatState {
  return {
    ...state,
    combatants: state.combatants.map((c) => (c.id === id && c.helpAdvantage ? { ...c, helpAdvantage: false } : c)),
  };
}

/** 126: danno da caduta (1d6 ogni 20 ft, 0 se cade meno di 20 ft) */
export function fallingDamage(feet: number): string {
  const dice = Math.floor(feet / 20);
  return dice > 0 ? `${dice}d6` : '0';
}

/** 130: export del log di combattimento in Markdown */
export function combatLogMarkdown(state: CombatState): string {
  const lines = [`# Log di combattimento — round ${state.round}`, ''];
  for (const l of state.log) lines.push(`- ${l}`);
  return lines.join('\n');
}

/** 134: taglia del token in celle (1-4) */
export function setTokenSize(c: CombatState, id: string, size: number): CombatState {
  if (!c.map) return c;
  const n = Math.max(1, Math.min(4, Math.round(size)));
  return { ...c, map: { ...c.map, tokens: { ...c.map.tokens, [id]: { ...c.map.tokens[id], size: n } } } };
}

/** 136: aura/emanazione attorno a un token (raggio in celle, 0 = rimossa) */
export function setAura(c: CombatState, tokenId: string, cells: number): CombatState {
  if (!c.map) return c;
  const auras = { ...(c.map.auras ?? {}) };
  if (cells > 0) auras[tokenId] = Math.round(cells); else delete auras[tokenId];
  return { ...c, map: { ...c.map, auras } };
}

/** 138: forma della griglia (quadrata/esagonale) */
export function setGridShape(c: CombatState, shape: 'square' | 'hex'): CombatState {
  if (!c.map) return c;
  return { ...c, map: { ...c.map, gridShape: shape } };
}

/** 139: scala dello sfondo mappa (ft per pixel) */
export function setMapBgScale(c: CombatState, ftPerPx: number | null): CombatState {
  if (!c.map) return c;
  return { ...c, map: { ...c.map, bgScaleFtPerPx: ftPerPx && ftPerPx > 0 ? ftPerPx : undefined } };
}

/** 133: misura multi-tratto (somma dei segmenti, in celle e ft) */
export function measurePath(points: [number, number][]): { cells: number; ft: number } {
  let cells = 0;
  for (let i = 1; i < points.length; i++) {
    const [ax, ay] = points[i - 1];
    const [bx, by] = points[i];
    cells += Math.max(Math.abs(bx - ax), Math.abs(by - ay)); // movimento su griglia (Chebyshev)
  }
  return { cells, ft: cells * 5 };
}

/** 137: ping colorato */
export function addPingColored(c: CombatState, x: number, y: number, by: string, color = '#e3a92f'): CombatState {
  const ping: MapPing = { id: `p-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, x, y, by, at: new Date().toISOString(), color } as MapPing;
  if (!c.map) return c;
  const pings = [...(c.map.pings ?? []), ping].slice(-20);
  return { ...c, map: { ...c.map, pings } };
}

/** 140: preset vista mappa (zoom + centro), salvabile e riapplicabile */
export function setMapView(c: CombatState, view: { zoom: number; cx: number; cy: number }): CombatState {
  return { ...c, mapView: view };
}
