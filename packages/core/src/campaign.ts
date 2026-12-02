import type { Character, Currency, HouseRules, InventoryItem, ItemRarity } from './types.js';
import type { Registry, SrdData } from './registry.js';
import type { CombatState, CombatTemplate } from './rules/combat.js';
import {
  addEnemy,
  attack,
  clearTemplate,
  currentCombatant,
  damageCombatant,
  ensureMap,
  healCombatant,
  moveCombatant,
  moveToken,
  nextTurn,
  reorderCombatants,
  rerollInitiatives,
  setCombatantCondition,
  setFogRect,
  clearFog,
  setLight,
  setMapBg,
  setMapGrid,
  setMapSize,
  setTemplate,
  setTokenHidden,
  addStroke,
  clearStrokes,
  addPing,
  setTurnTimer,
  startPartyCombat,
  useBonus,
  useReaction,
  type AttackMods,
} from './rules/combat.js';
import { addCurrencyRaw, addItem, removeItem } from './rules/inventory.js';
import { exhaustionEffects } from './rules/exhaustion.js';
import { hasAdvantage, damageBonusDice } from './rules/effects.js';
import { addCondition, removeCondition } from './rules/conditions.js';
import { addXp, damage, heal } from './character.js';
import { maxHp } from './rules/derived.js';

export interface PlayerInfo {
  id: string;
  name: string;
  role: 'master' | 'player';
  characterId?: string;
  /** account del server (se il giocatore era loggato): usato dalla blocklist della campagna */
  username?: string;
  /** false = disconnesso (in grace period, in attesa di riconnessione); undefined/true = online */
  online?: boolean;
  /** true = AFK (visibile nella party e nel pannello master) */
  afk?: boolean;
  /** true = mano alzata (richiesta di attenzione dal giocatore) */
  handRaised?: boolean;
  /** colore personalizzato del nome in chat e party strip */
  color?: string;
}

export interface CampaignVote {
  id: string;
  question: string;
  byId: string;
  at: string;
  yes: string[];
  no: string[];
}

/** 142: alza/abbassa la mano di un giocatore */
export function setHandRaised(c: Campaign, playerId: string, on: boolean): Campaign {
  return { ...c, players: c.players.map((p) => (p.id === playerId ? { ...p, handRaised: on } : p)) };
}

/** 149: colore personalizzato del giocatore */
export function setPlayerColor(c: Campaign, playerId: string, color: string | null): Campaign {
  return { ...c, players: c.players.map((p) => (p.id === playerId ? { ...p, color: color ?? undefined } : p)) };
}

/** 143: avvia una votazione rapida sì/no */
export function startVote(c: Campaign, playerId: string, question: string): Campaign {
  const vote: CampaignVote = { id: uid('vote'), question, byId: playerId, at: new Date().toISOString(), yes: [], no: [] };
  return { ...c, votes: [...(c.votes ?? []), vote].slice(-5) };
}

/** 143: vota sì/no (un voto per giocatore, modificabile) */
export function castVote(c: Campaign, playerId: string, voteId: string, yes: boolean): Campaign {
  return {
    ...c,
    votes: (c.votes ?? []).map((v) => {
      if (v.id !== voteId) return v;
      const others = (arr: string[]) => arr.filter((x) => x !== playerId);
      return { ...v, yes: yes ? [...others(v.yes), playerId] : others(v.yes), no: yes ? others(v.no) : [...others(v.no), playerId] };
    }),
  };
}

/** 148: menzioni @nome nei messaggi chat */
export function mentionsOf(text: string, players: { id: string; name: string }[]): string[] {
  const ids: string[] = [];
  for (const p of players) {
    const esc = p.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (new RegExp('@' + esc + '\\b', 'i').test(text)) ids.push(p.id);
  }
  return ids;
}

/** 145: registra un accesso alla campagna */
export function logAccess(c: Campaign, user: string, ip?: string): Campaign {
  const entry = { user, at: new Date().toISOString(), ip };
  return { ...c, accessLog: [...(c.accessLog ?? []), entry].slice(-100) };
}

/** 146: export/import della campagna completa (.5ecampaign) */
export function exportCampaign(c: Campaign): string {
  return JSON.stringify({ app: '5emanager', kind: 'campaign', version: 1, exportedAt: new Date().toISOString(), campaign: c }, null, 2);
}

export function importCampaign(json: string): { ok: boolean; campaign?: Campaign; errors: string[] } {
  try {
    const data = JSON.parse(json);
    if (data?.kind !== 'campaign' || !data?.campaign?.id) return { ok: false, errors: ['File .5ecampaign non valido'] };
    return { ok: true, campaign: migrateCampaign(data.campaign as Campaign), errors: [] };
  } catch {
    return { ok: false, errors: ['JSON non valido'] };
  }
}

/** marca un giocatore online/offline (usato da server e host P2P su disconnessione/riconnessione) */
export function setPlayerOnline(c: Campaign, playerId: string, online: boolean): Campaign {
  const p = c.players.find((x) => x.id === playerId);
  if (p) p.online = online;
  return c;
}

/** messaggio della chat di campagna */
export interface ChatMessage {
  id: string;
  fromId: string;
  from: string;
  text: string;
  at: string;
  /** se presente: sussurro privato (visibile a mittente, destinatario e master) */
  toId?: string;
  /** reazioni emoji: emoji -> id dei giocatori che hanno reagito */
  reactions?: Record<string, string[]>;
}

/** giocatore bloccato dal master: non puo' rientrare in campagna (per id/token, username o nome) */
export interface BlockedPlayer {
  id: string;
  name: string;
  username?: string;
  at: string;
  reason?: string;
}

/** promemoria di campagna: impostato dal master per un giocatore, con scadenza e on/off */
export interface CampaignReminder {
  id: string;
  playerId: string;
  /** ISO: quando scatta il promemoria */
  at: string;
  text: string;
  /** false = sospeso dal master (riattivabile) */
  active: boolean;
  /** true quando il giocatore lo ha visto (dismiss) */
  notified?: boolean;
}

/** evento del log di campagna: ogni voce ha timestamp ISO */
export interface CampaignEvent {
  at: string;
  /** categoria: combat | xp | hp | condition | moderation | reminder | player | ... */
  kind: string;
  text: string;
}

export interface Campaign {
  id: string;
  name: string;
  passwordHash: string;
  houseRules: HouseRules;
  /** contenuti custom della campagna (aggiunti al set SRD) */
  custom: Partial<SrdData>;
  players: PlayerInfo[];
  characters: Record<string, Character>;
  combat: CombatState | null;
  /** inventario di gruppo condiviso (loot) */
  groupInventory: InventoryItem[];
  /** tesoreria di gruppo */
  groupCurrency: Currency;
  /** note di sessione condivise (visibili a tutti, modificabili dal master) */
  notes: string;
  /** chat di campagna (ultimi messaggi, cap 200) */
  chat: ChatMessage[];
  /** statistiche di campagna (aggiornate dalle azioni di combattimento) */
  stats: CampaignStats;
  /** giocatori bloccati dal master (blockPlayer): il join li rifiuta */
  blockedPlayers?: BlockedPlayer[];
  /** promemoria impostati dal master per i giocatori (sincronizzati a tutti) */
  reminders?: CampaignReminder[];
  /** log eventi di campagna con timestamp (cap 300) */
  events?: CampaignEvent[];
  /** id dei messaggi chat fissati in cima (solo master; cap 20) */
  pinned?: string[];
  /** note private del master: il server le manda solo al master (mai agli altri giocatori) */
  masterNotes?: string;
  /** votazioni rapide (sì/no) avviate in chat */
  votes?: CampaignVote[];
  /** storico accessi alla campagna (chi, quando, da quale IP) */
  accessLog?: { user: string; at: string; ip?: string }[];
  /** true = campagna in pausa: i giocatori non possono fare azioni (solo chat/reazioni/AFK) */
  paused?: boolean;
  createdAt: string;
  updatedAt: string;
}

/** statistiche di campagna: contatori cumulativi delle sessioni di gioco */
export interface CampaignStats {
  attacks: number;
  damageDealt: number;
  damageTaken: number;
  healed: number;
  kills: number;
  rounds: number;
}

export const DEFAULT_STATS: CampaignStats = { attacks: 0, damageDealt: 0, damageTaken: 0, healed: 0, kills: 0, rounds: 0 };

const ZERO_CURRENCY: Currency = { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 };

/** snapshot di una campagna P2P salvata in locale dall'host (sincronizzabile sull'account remoto) */
export interface SavedCampaignSnapshot {
  id: string;
  name: string;
  savedAt: string;
  /** snapshot della campagna con passwordHash azzerato (la password non si salva mai) */
  campaign: Campaign;
}

/** riempe i campi mancanti delle campagne salvate prima della migrazione (group inventory, note...) */
export function migrateCampaign(c: Campaign): Campaign {
  return {
    ...c,
    groupInventory: c.groupInventory ?? [],
    groupCurrency: c.groupCurrency ?? { ...ZERO_CURRENCY },
    notes: c.notes ?? '',
    chat: c.chat ?? [],
    stats: { ...DEFAULT_STATS, ...(c.stats ?? {}) },
    blockedPlayers: c.blockedPlayers ?? [],
    reminders: c.reminders ?? [],
    events: c.events ?? [],
    pinned: c.pinned ?? [],
    masterNotes: c.masterNotes ?? '',
    paused: c.paused ?? false,
  };
}

/** true se il giocatore e' nella blocklist della campagna (per id via token di rientro, username o nome) */
export function isPlayerBlocked(c: Campaign, opts: { playerId?: string; username?: string; name?: string }): BlockedPlayer | undefined {
  const blocked = c.blockedPlayers ?? [];
  if (opts.playerId && blocked.some((b) => b.id === opts.playerId)) return blocked.find((b) => b.id === opts.playerId);
  if (opts.username) {
    const u = opts.username.toLowerCase();
    const byUser = blocked.find((b) => b.username && b.username.toLowerCase() === u);
    if (byUser) return byUser;
  }
  if (!opts.username && opts.name) {
    const n = opts.name.trim().toLowerCase();
    if (n) return blocked.find((b) => b.name.trim().toLowerCase() === n);
  }
  return undefined;
}

/**
 * Prepara una campagna P2P salvata in locale per essere ripresa dall'host:
 * **stesso id** (così resta una sola voce nella lista delle salvate e la scheda
 * "campagna:<id>" del master resta collegata), solo il master come giocatore,
 * niente schede/combattimento delle sessioni passate (i giocatori rientrano con
 * un id nuovo e ricaricano la scheda).
 * La password NON viene salvata su disco: è facoltativa — quella passata diventa
 * la nuova passwordHash (stringa vuota = anyone can join).
 * Restano: nome, house-rules, custom, note, inventario/tesoro di gruppo, createdAt.
 */
export function resumeCampaign(saved: Campaign, password: string, master: PlayerInfo): Campaign {
  return {
    ...migrateCampaign(saved),
    id: saved.id,
    passwordHash: password,
    players: [master],
    characters: {},
    combat: null,
    updatedAt: new Date().toISOString(),
  };
}

let uidCounter = 0;
export function uid(prefix = 'id'): string {
  uidCounter = (uidCounter + 1) % 1e6;
  return `${prefix}-${Date.now().toString(36)}-${uidCounter.toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

/** duplica una scheda: nuovo id, nome + " (copia)", copia profonda (diario/versioni indipendenti) */
export function duplicateCharacter(char: Character): Character {
  const copy = JSON.parse(JSON.stringify(char)) as Character;
  copy.id = uid('ch');
  copy.name = `${char.name} (copia)`.slice(0, 60);
  copy.updatedAt = new Date().toISOString();
  return copy;
}

export type ClientAction =
  | { kind: 'setCharacter'; character: Character }
  | { kind: 'startCombat' }
  | { kind: 'addEnemy'; enemyId: string; count?: number }
  | { kind: 'rollInitiative' }
  | { kind: 'attack'; targetId: string; attackIndex?: number }
  | { kind: 'move'; amount: number }
  | { kind: 'useBonus' }
  | { kind: 'useReaction' }
  | { kind: 'setCondition'; targetId: string; conditionId: string; on: boolean; rounds?: number }
  | { kind: 'damage'; targetId: string; amount: number }
  | { kind: 'heal'; targetId: string; amount: number }
  | { kind: 'nextTurn' }
  | { kind: 'endCombat' }
  | { kind: 'setTurnTimer'; seconds: number }
  | { kind: 'addCustom'; data: Partial<SrdData> }
  | { kind: 'leave' }
  | { kind: 'kickPlayer'; playerId: string }
  | { kind: 'blockPlayer'; playerId: string; reason?: string }
  | { kind: 'unblockPlayer'; playerId: string }
  | { kind: 'reportPlayer'; playerId: string; reason?: string }
  | { kind: 'saveP2PCampaign'; saved: SavedCampaignSnapshot }
  | { kind: 'deleteP2PCampaign'; id: string }
  | { kind: 'saveCharacter'; character: Character }
  | { kind: 'deleteCharacter'; characterId: string }
  | { kind: 'useCharacter'; characterId: string }
  | { kind: 'masterDamage'; playerId: string; amount: number }
  | { kind: 'masterHeal'; playerId: string; amount: number }
  | { kind: 'masterAddXp'; playerId: string; amount: number }
  | { kind: 'masterSetCondition'; playerId: string; conditionId: string; on: boolean }
  | { kind: 'dropConcentration' }
  | { kind: 'deleteCampaign' }
  | { kind: 'masterAddXpAll'; amount: number }
  | { kind: 'groupAddItem'; item: { name: string; quantity?: number; weight?: number; valueGp?: number; rarity?: ItemRarity; magic?: boolean; spellId?: string } }
  | { kind: 'chat'; text: string }
  /** sussurro privato a un giocatore (visibile a mittente, destinatario e master) */
  | { kind: 'whisper'; toPlayerId: string; text: string }
  /** toggle di una reazione emoji su un messaggio */
  | { kind: 'reactChat'; id: string; emoji: string; on: boolean }
  /** imposta AFK (solo su sé stessi) */
  | { kind: 'setAfk'; afk: boolean }
  /** master: passa il ruolo di master a un altro giocatore */
  | { kind: 'transferMaster'; playerId: string }
  /** master: mette in pausa / riprende la campagna (blocca le azioni dei giocatori) */
  | { kind: 'setPaused'; on: boolean }
  | { kind: 'groupRemoveItem'; itemId: string }
  | { kind: 'groupGiveItem'; itemId: string; playerId: string }
  /** master: trasferisce un oggetto dall'inventario di un giocatore a un altro */
  | { kind: 'transferItem'; fromPlayerId: string; toPlayerId: string; itemId: string }
  | { kind: 'groupAddCurrency'; amount: Partial<Currency> }
  | { kind: 'setTemplate'; template: CombatTemplate }
  | { kind: 'clearTemplate' }
  | { kind: 'setCampaignNote'; text: string }
  /** master: imposta (o sostituisce) il promemoria attivo per un giocatore */
  | { kind: 'setReminder'; playerId: string; at: string; text: string }
  /** master: sospende (on=false) o riattiva un promemoria */
  | { kind: 'toggleReminder'; id: string; on: boolean }
  /** master elimina; il giocatore può eliminare solo i propri */
  | { kind: 'deleteReminder'; id: string }
  /** giocatore: marca il proprio promemoria come visto */
  | { kind: 'dismissReminder'; id: string }
  /** mappa tattica: sposta il token di un combattente (master sempre, PG sul proprio turno) */
  | { kind: 'moveToken'; targetId: string; x: number; y: number }
  /** mappa tattica: ridimensiona la griglia (solo master) */
  | { kind: 'setMapSize'; cols: number; rows: number }
  | { kind: 'setMapBg'; url: string | null }
  | { kind: 'setMapGrid'; gridFt: number; color?: string }
  | { kind: 'setTokenHidden'; tokenId: string; hidden: boolean }
  | { kind: 'drawStroke'; points: string; color: string }
  | { kind: 'clearStrokes' }
  | { kind: 'pingMap'; x: number; y: number }
  | { kind: 'reorderCombat'; from: number; to: number }
  /** master: note private (visibili solo a lui) */
  | { kind: 'setMasterNotes'; text: string }
  /** mappa tattica: copre/scopre la nebbia su un rettangolo di celle (solo master) */
  | { kind: 'setFogRect'; x0: number; y0: number; x1: number; y1: number; on: boolean }
  /** mappa tattica: rimuove tutta la nebbia (solo master) */
  | { kind: 'clearFog' }
  /** mappa tattica: raggio di luce di un token in celle (solo master; 0 = toglie) */
  | { kind: 'setLight'; tokenId: string; cells: number }
  /** chat: fissa/sfissa un messaggio in cima (solo master) */
  | { kind: 'pinChat'; id: string; on: boolean }
  /** promemoria server sull'account (gestiti dal server, non dalla campagna): solo per il tipo, intercettati prima di applyCampaignAction */
  | { kind: 'addReminder'; text: string; at: string }
  | { kind: 'delReminder'; id: string }
  | { kind: 'listReminders' };

const EVENT_MAX = 300;

/** aggiunge un evento con timestamp al log di campagna (cap 300) */
function pushEvent(c: Campaign, kind: string, text: string): Campaign {
  const ev: CampaignEvent = { at: new Date().toISOString(), kind, text };
  return { ...c, events: [...(c.events ?? []), ev].slice(-EVENT_MAX), updatedAt: ev.at };
}

/** evento di log (con timestamp) per le azioni rilevanti del diario di campagna */
function eventFor(c: Campaign, playerId: string, action: ClientAction): { kind: string; text: string } | null {
  const who = c.players.find((p) => p.id === playerId)?.name ?? playerId;
  const targetName = (pid?: string) => (pid ? c.players.find((p) => p.id === pid)?.name ?? pid : undefined);
  const remPlayer = 'id' in action ? targetName(c.reminders?.find((r) => r.id === (action as { id: string }).id)?.playerId) : undefined;
  switch (action.kind) {
    case 'startCombat': return { kind: 'combat', text: `${who} inizia il combattimento` };
    case 'endCombat': return { kind: 'combat', text: `${who} termina il combattimento` };
    case 'kickPlayer': return { kind: 'moderation', text: `${who} espelle ${targetName(action.playerId)}` };
    case 'blockPlayer': return { kind: 'moderation', text: `${who} blocca ${targetName(action.playerId)}${action.reason ? ` — ${action.reason}` : ''}` };
    case 'unblockPlayer': return { kind: 'moderation', text: `${who} sblocca ${targetName(action.playerId)}` };
    case 'reportPlayer': return { kind: 'moderation', text: `${who} segnala ${targetName(action.playerId)}${action.reason ? ` — ${action.reason}` : ''}` };
    case 'masterAddXp': return { kind: 'xp', text: `${who} dà ${action.amount} XP a ${targetName(action.playerId)}` };
    case 'masterAddXpAll': return { kind: 'xp', text: `${who} dà ${action.amount} XP a tutti` };
    case 'masterDamage': return { kind: 'hp', text: `${who} infligge ${action.amount} danni a ${targetName(action.playerId)}` };
    case 'transferItem': return { kind: 'player', text: `${who} trasferisce un oggetto a ${targetName(action.toPlayerId)}` };
    case 'setMapBg': return { kind: 'map', text: `${who} cambia lo sfondo della mappa` };
    case 'setMapGrid': return { kind: 'map', text: `${who} cambia la griglia della mappa (${action.gridFt || 'spenta'} ft)` };
    case 'reorderCombat': return { kind: 'combat', text: `${who} riordina l'ordine di turno` };
    case 'pingMap': return null; // i ping non intasano il log
    case 'drawStroke': case 'clearStrokes': case 'setTokenHidden': case 'setMasterNotes': return null;
    case 'masterHeal': return { kind: 'hp', text: `${who} cura ${action.amount} PF a ${targetName(action.playerId)}` };
    case 'masterSetCondition': return { kind: 'condition', text: `${who} ${action.on ? 'aggiunge' : 'rimuove'} ${action.conditionId} a ${targetName(action.playerId)}` };
    case 'setReminder': return { kind: 'reminder', text: `${who} imposta un promemoria per ${targetName(action.playerId)} (${action.at})` };
    case 'toggleReminder': return { kind: 'reminder', text: `${who} ${action.on ? 'riattiva' : 'sospende'} un promemoria${remPlayer ? ` di ${remPlayer}` : ''}` };
    case 'deleteReminder': return { kind: 'reminder', text: `${who} elimina un promemoria${remPlayer ? ` di ${remPlayer}` : ''}` };
    case 'leave': return { kind: 'player', text: `${who} esce dalla campagna` };
    case 'setFogRect': return { kind: 'map', text: `${who} ${action.on ? 'copre con la nebbia' : 'scopre'} un\'area della mappa (${Math.abs(action.x1 - action.x0) + 1}×${Math.abs(action.y1 - action.y0) + 1})` };
    case 'clearFog': return { kind: 'map', text: `${who} rimuove tutta la nebbia dalla mappa` };
    case 'setLight': return { kind: 'map', text: `${who} imposta la luce a ${action.cells > 0 ? `${action.cells} celle` : 'spenta'} su un token` };
    case 'pinChat': return { kind: 'chat', text: `${who} ${action.on ? 'fissa' : 'sfissa'} un messaggio in chat` };
    case 'transferMaster': return { kind: 'moderation', text: `${who} passa il ruolo di master a ${targetName(action.playerId)}` };
    case 'setPaused': return { kind: 'player', text: `${who} ${action.on ? 'mette in pausa' : 'riprende'} la campagna` };
    case 'whisper': case 'reactChat': case 'setAfk': return null; // non intasano il log
    default: return null;
  }
}

/**
 * applica un'azione allo stato della campagna — PURO (niente I/O, niente fs):
 * usata dal server Node (che poi salva su disco) e dall'host P2P nel browser.
 * Ritorna [campaign, errore?]. Le azioni rilevanti vengono anche registrate
 * nel log eventi di campagna con timestamp.
 */
export function applyCampaignAction(c: Campaign, playerId: string, reg: Registry, action: ClientAction): [Campaign, string?] {
  const res = applyCampaignActionInner(c, playerId, reg, action);
  if (res[1]) return res;
  const ev = eventFor(res[0], playerId, action);
  return ev ? [pushEvent(res[0], ev.kind, ev.text)] : res;
}

function applyCampaignActionInner(c: Campaign, playerId: string, reg: Registry, action: ClientAction): [Campaign, string?] {
  const player = c.players.find((p) => p.id === playerId);
  if (!player) return [c, 'Giocatore non trovato'];
  const isMaster = player.role === 'master';
  const combat = c.combat;
  const cur = combat ? currentCombatant(combat) : undefined;
  const isTurn = cur !== undefined && (cur.isPlayer && c.characters[playerId]?.id === cur.id);

  // campagna in pausa: i giocatori possono solo chattare/reagire/mettersi AFK
  if (c.paused && !isMaster && action.kind !== 'chat' && action.kind !== 'whisper' && action.kind !== 'reactChat' && action.kind !== 'setAfk') {
    return [c, 'La campagna è in pausa dal master'];
  }

  switch (action.kind) {
    case 'setCharacter':
      c.characters[playerId] = action.character;
      player.characterId = action.character.id;
      return [c];

    case 'chat': {
      const text = String(action.text ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, 500);
      if (!text) return [c, 'Messaggio vuoto'];
      const msg: ChatMessage = { id: uid('msg'), fromId: playerId, from: player.name, text, at: new Date().toISOString() };
      c.chat = [...(c.chat ?? []), msg].slice(-200);
      return [c];
    }

    case 'whisper': {
      const to = c.players.find((p) => p.id === action.toPlayerId);
      if (!to) return [c, 'Destinatario non trovato'];
      const text = String(action.text ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, 500);
      if (!text) return [c, 'Messaggio vuoto'];
      const msg: ChatMessage = { id: uid('msg'), fromId: playerId, from: player.name, text, at: new Date().toISOString(), toId: action.toPlayerId };
      c.chat = [...(c.chat ?? []), msg].slice(-200);
      return [c];
    }

    case 'reactChat': {
      const msg = (c.chat ?? []).find((m) => m.id === action.id);
      if (!msg) return [c, 'Messaggio non trovato'];
      const emoji = String(action.emoji ?? '').slice(0, 8);
      if (!emoji) return [c, 'Emoji non valida'];
      const reactions = { ...(msg.reactions ?? {}) };
      const list = [...(reactions[emoji] ?? [])];
      const i = list.indexOf(playerId);
      if (action.on && i < 0) list.push(playerId);
      if (!action.on && i >= 0) list.splice(i, 1);
      if (list.length) reactions[emoji] = list;
      else delete reactions[emoji];
      if (Object.keys(reactions).length > 8) return [c, 'Troppe reazioni su questo messaggio'];
      msg.reactions = reactions;
      return [c];
    }

    case 'setAfk': {
      player.afk = !!action.afk;
      return [c];
    }

    case 'transferMaster': {
      if (!isMaster) return [c, 'Solo il master può trasferire il ruolo di master'];
      const target = c.players.find((p) => p.id === action.playerId);
      if (!target || target.role === 'master') return [c, 'Giocatore non valido'];
      player.role = 'player';
      target.role = 'master';
      return [c];
    }

    case 'setPaused': {
      if (!isMaster) return [c, 'Solo il master può mettere in pausa la campagna'];
      c.paused = !!action.on;
      return [c];
    }

    case 'leave':
      c.players = c.players.filter((x) => x.id !== playerId);
      return [c];

    case 'setFogRect': {
      if (!isMaster) return [c, 'Solo il master può gestire la nebbia della mappa'];
      if (!c.combat) return [c, 'Nessun combattimento in corso'];
      c.combat = setFogRect(c.combat, action.x0, action.y0, action.x1, action.y1, action.on);
      return [c];
    }

    case 'clearFog': {
      if (!isMaster) return [c, 'Solo il master può pulire la nebbia'];
      if (!c.combat) return [c, 'Nessun combattimento in corso'];
      c.combat = clearFog(c.combat);
      return [c];
    }

    case 'setLight': {
      if (!isMaster) return [c, 'Solo il master può impostare le luci'];
      if (!c.combat) return [c, 'Nessun combattimento in corso'];
      if (!c.combat.combatants.some((cb) => cb.id === action.tokenId)) return [c, 'Combattente non trovato'];
      c.combat = setLight(c.combat, action.tokenId, action.cells);
      return [c];
    }

    case 'pinChat': {
      if (!isMaster) return [c, 'Solo il master può fissare i messaggi'];
      if (!(c.chat ?? []).some((m) => m.id === action.id)) return [c, 'Messaggio non trovato'];
      const set = new Set(c.pinned ?? []);
      if (action.on) set.add(action.id);
      else set.delete(action.id);
      c.pinned = [...set].filter((id) => (c.chat ?? []).some((m) => m.id === id)).slice(-20);
      return [c];
    }

    case 'setReminder': {
      if (!isMaster) return [c, 'Solo il master può impostare i promemoria'];
      const target = c.players.find((p) => p.id === action.playerId);
      if (!target) return [c, 'Giocatore non trovato'];
      const at = new Date(action.at);
      if (isNaN(at.getTime())) return [c, 'Data non valida'];
      const text = String(action.text ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, 300);
      if (!text) return [c, 'Testo del promemoria vuoto'];
      // un solo promemoria ATTIVO per giocatore: quello nuovo sostituisce il vecchio attivo
      const r: CampaignReminder = { id: uid('rem'), playerId: action.playerId, at: at.toISOString(), text, active: true };
      c.reminders = [...(c.reminders ?? []).filter((x) => !(x.playerId === action.playerId && x.active)), r].slice(-50);
      return [c];
    }

    case 'toggleReminder': {
      if (!isMaster) return [c, 'Solo il master può sospendere/riattivare i promemoria'];
      if (!(c.reminders ?? []).some((x) => x.id === action.id)) return [c, 'Promemoria non trovato'];
      c.reminders = (c.reminders ?? []).map((x) => (x.id === action.id ? { ...x, active: action.on } : x));
      return [c];
    }

    case 'deleteReminder': {
      const mine = (c.reminders ?? []).some((x) => x.id === action.id && x.playerId === playerId);
      if (!isMaster && !mine) return [c, 'Non puoi eliminare questo promemoria'];
      c.reminders = (c.reminders ?? []).filter((x) => x.id !== action.id);
      return [c];
    }

    case 'dismissReminder': {
      const r = (c.reminders ?? []).find((x) => x.id === action.id);
      if (!r || r.playerId !== playerId) return [c, 'Promemoria non trovato'];
      c.reminders = (c.reminders ?? []).map((x) => (x.id === action.id ? { ...x, notified: true } : x));
      return [c];
    }

    case 'kickPlayer': {
      if (!isMaster) return [c, 'Solo il master può espellere un giocatore'];
      if (action.playerId === playerId) return [c, 'Non puoi espellere te stesso (usa "Esci")'];
      if (!c.players.some((p) => p.id === action.playerId)) return [c, 'Giocatore non trovato'];
      c.players = c.players.filter((x) => x.id !== action.playerId);
      delete c.characters[action.playerId];
      return [c];
    }

    case 'blockPlayer': {
      if (!isMaster) return [c, 'Solo il master può bloccare un giocatore'];
      if (action.playerId === playerId) return [c, 'Non puoi bloccare te stesso (usa "Esci")'];
      const target = c.players.find((p) => p.id === action.playerId);
      if (!target) return [c, 'Giocatore non trovato'];
      c.players = c.players.filter((x) => x.id !== action.playerId);
      delete c.characters[action.playerId];
      const reason = String(action.reason ?? '').trim().slice(0, 200);
      c.blockedPlayers = [
        ...(c.blockedPlayers ?? []).filter((b) => b.id !== target.id),
        { id: target.id, name: target.name, username: target.username, at: new Date().toISOString(), reason: reason || undefined },
      ];
      return [c];
    }

    case 'unblockPlayer': {
      if (!isMaster) return [c, 'Solo il master può sbloccare un giocatore'];
      c.blockedPlayers = (c.blockedPlayers ?? []).filter((b) => b.id !== action.playerId);
      return [c];
    }

    case 'reportPlayer': {
      // la segnalazione non cambia lo stato di campagna: il server la scrive nel moderation log
      if (action.playerId === playerId) return [c, 'Non puoi segnalare te stesso'];
      if (!c.players.some((p) => p.id === action.playerId)) return [c, 'Giocatore non trovato'];
      return [c];
    }

    case 'addCustom': {
      if (!isMaster) return [c, 'Solo il master può aggiungere contenuti custom'];
      const merge = (key: keyof SrdData) => {
        if (Array.isArray(action.data[key])) {
          const cur = (c.custom[key] ?? []) as unknown[];
          c.custom[key] = [...cur, ...(action.data[key] as unknown[])] as never;
        }
      };
      (['classes', 'subclasses', 'races', 'spells', 'weapons', 'armors', 'feats', 'enemies'] as (keyof SrdData)[]).forEach(merge);
      return [c];
    }

    case 'startCombat': {
      if (!isMaster) return [c, 'Solo il master può iniziare il combattimento'];
      const chars: Character[] = c.players.map((p) => c.characters[p.id]).filter((ch): ch is Character => !!ch);
      if (chars.length === 0) return [c, 'Nessun personaggio caricato: i giocatori devono importare la scheda'];
      c.combat = startPartyCombat(chars, reg);
      return [c];
    }

    case 'endCombat':
      if (!isMaster) return [c, 'Solo il master può terminare il combattimento'];
      c.combat = null;
      return [c];

    case 'setTurnTimer':
      if (!isMaster) return [c, 'Solo il master può impostare il timer di turno'];
      if (!c.combat) return [c, 'Nessun combattimento in corso'];
      c.combat = setTurnTimer(c.combat, action.seconds);
      return [c];

    case 'addEnemy':
      if (!isMaster) return [c, 'Solo il master può aggiungere nemici'];
      if (!c.combat) return [c, 'Nessun combattimento in corso'];
      c.combat = addEnemy(c.combat, reg, action.enemyId, action.count ?? 1);
      return [c];

    case 'rollInitiative':
      if (!c.combat) return [c, 'Nessun combattimento in corso'];
      c.combat = rerollInitiatives(c.combat);
      return [c];

    case 'attack': {
      if (!c.combat) return [c, 'Nessun combattimento in corso'];
      if (!isMaster && !isTurn) return [c, 'Non è il tuo turno'];
      const attackerId = isMaster && cur ? cur.id : c.characters[playerId]?.id;
      if (!attackerId) return [c, 'Personaggio non trovato'];
      const mods: AttackMods = {};
      const atkChar = c.characters[playerId] ?? Object.values(c.characters).find((ch) => ch.id === attackerId);
      if (atkChar) {
        if (exhaustionEffects(atkChar).disadvantageAttacksAndSaves) mods.disadvantage = true;
        if (hasAdvantage(atkChar, reg, 'attack')) mods.advantage = true;
        const dice = damageBonusDice(atkChar, reg).map((d) => d.dice);
        if (dice.length > 0) mods.extraDamageDice = dice;
      }
      const beforeHp = c.combat.combatants.find((x) => x.id === action.targetId)?.hp ?? 0;
      c.combat = attack(c.combat, attackerId, action.targetId, action.attackIndex ?? 0, mods);
      const afterHp = c.combat.combatants.find((x) => x.id === action.targetId)?.hp ?? 0;
      const dmg = Math.max(0, beforeHp - afterHp);
      c.stats.attacks += 1;
      c.stats.damageDealt += dmg;
      if (beforeHp > 0 && afterHp <= 0) c.stats.kills += 1;
      return [c];
    }

    case 'move': {
      if (!c.combat) return [c, 'Nessun combattimento in corso'];
      if (!isMaster && !isTurn) return [c, 'Non è il tuo turno'];
      const id = isMaster && cur ? cur.id : c.characters[playerId]?.id;
      if (!id) return [c, 'Personaggio non trovato'];
      c.combat = moveCombatant(c.combat, id, action.amount);
      return [c];
    }

    case 'useBonus':
    case 'useReaction': {
      if (!c.combat) return [c, 'Nessun combattimento in corso'];
      if (!isMaster && !isTurn) return [c, 'Non è il tuo turno'];
      const id = isMaster && cur ? cur.id : c.characters[playerId]?.id;
      if (!id) return [c, 'Personaggio non trovato'];
      c.combat = action.kind === 'useBonus' ? useBonus(c.combat, id) : useReaction(c.combat, id);
      return [c];
    }

    case 'setCondition': {
      if (!isMaster) return [c, 'Solo il master può gestire le condizioni'];
      if (!c.combat) return [c, 'Nessun combattimento in corso'];
      c.combat = setCombatantCondition(c.combat, action.targetId, action.conditionId, action.on, action.rounds ?? 1);
      return [c];
    }

    case 'damage':
    case 'heal': {
      if (!isMaster) return [c, 'Solo il master può modificare i PF direttamente'];
      if (!c.combat) return [c, 'Nessun combattimento in corso'];
      const before = c.combat.combatants.find((x) => x.id === action.targetId)?.hp ?? 0;
      c.combat = action.kind === 'damage' ? damageCombatant(c.combat, action.targetId, action.amount) : healCombatant(c.combat, action.targetId, action.amount);
      const after = c.combat.combatants.find((x) => x.id === action.targetId)?.hp ?? 0;
      if (action.kind === 'damage') {
        c.stats.damageTaken += Math.max(0, before - after);
        if (before > 0 && after <= 0) c.stats.kills += 1;
      } else {
        c.stats.healed += Math.max(0, after - before);
      }
      return [c];
    }

    case 'nextTurn': {
      if (!c.combat) return [c, 'Nessun combattimento in corso'];
      if (!isMaster && !isTurn) return [c, 'Non è il tuo turno'];
      c.combat = nextTurn(c.combat);
      c.stats.rounds = Math.max(c.stats.rounds, c.combat.round);
      return [c];
    }

    case 'masterDamage':
    case 'masterHeal':
    case 'masterAddXp':
    case 'masterSetCondition': {
      if (!isMaster) return [c, 'Solo il master può usare queste azioni'];
      const ch = c.characters[action.playerId];
      if (!ch) return [c, 'Quel giocatore non ha caricato la scheda'];
      if (action.kind === 'masterDamage') {
        const before = ch.hp.current;
        c.characters[action.playerId] = damage(ch, action.amount);
        if (c.combat) c.combat = damageCombatant(c.combat, ch.id, action.amount);
        c.stats.damageTaken += Math.max(0, before - c.characters[action.playerId].hp.current);
        if (before > 0 && c.characters[action.playerId].hp.current <= 0) c.stats.kills += 1;
      } else if (action.kind === 'masterHeal') {
        const before = ch.hp.current;
        c.characters[action.playerId] = heal(ch, action.amount, maxHp(ch, reg));
        if (c.combat) c.combat = healCombatant(c.combat, ch.id, action.amount);
        c.stats.healed += Math.max(0, c.characters[action.playerId].hp.current - before);
      } else if (action.kind === 'masterAddXp') {
        c.characters[action.playerId] = addXp(ch, action.amount);
      } else {
        c.characters[action.playerId] = action.on ? addCondition(ch, action.conditionId) : removeCondition(ch, action.conditionId);
        if (c.combat) c.combat = setCombatantCondition(c.combat, ch.id, action.conditionId, action.on, 99);
      }
      return [c];
    }

    case 'dropConcentration': {
      const ch = c.characters[playerId];
      if (ch) c.characters[playerId] = { ...ch, concentrationSpellId: undefined, updatedAt: new Date().toISOString() };
      if (c.combat) {
        c.combat = {
          ...c.combat,
          combatants: c.combat.combatants.map((cb) => (ch && cb.id === ch.id ? { ...cb, concentrating: undefined } : cb)),
        };
      }
      return [c];
    }

    case 'masterAddXpAll': {
      if (!isMaster) return [c, 'Solo il master può dare XP a tutta la party'];
      for (const pid of Object.keys(c.characters)) {
        c.characters[pid] = addXp(c.characters[pid], action.amount);
      }
      return [c];
    }

    case 'groupAddItem': {
      const item: InventoryItem = {
        id: uid('grp'),
        name: action.item.name,
        kind: 'treasure',
        quantity: Math.max(1, action.item.quantity ?? 1),
        weight: action.item.weight ?? 0,
        equipped: false,
        magic: action.item.magic ?? false,
        attuned: false,
        valueGp: action.item.valueGp,
        rarity: action.item.rarity,
        spellId: action.item.spellId,
      };
      c.groupInventory = [...c.groupInventory, item];
      if (c.combat) c.combat.log = [...c.combat.log, `🎒 ${player.name} aggiunge al gruppo: ${item.name}${item.quantity > 1 ? ` x${item.quantity}` : ''}.`];
      return [c];
    }

    case 'groupRemoveItem': {
      if (!isMaster) return [c, 'Solo il master può rimuovere oggetti dal gruppo'];
      c.groupInventory = c.groupInventory.filter((i) => i.id !== action.itemId);
      return [c];
    }

    case 'groupGiveItem': {
      if (!isMaster) return [c, 'Solo il master può assegnare oggetti ai giocatori'];
      const item = c.groupInventory.find((i) => i.id === action.itemId);
      const target = c.characters[action.playerId];
      if (!item || !target) return [c, 'Oggetto o giocatore non trovato'];
      c.groupInventory = c.groupInventory.filter((i) => i.id !== action.itemId);
      const r = addItem(target, { ...item, id: undefined });
      c.characters[action.playerId] = r.character;
      return [c];
    }

    case 'transferItem': {
      if (!isMaster) return [c, 'Solo il master può trasferire oggetti tra giocatori'];
      const from = c.characters[action.fromPlayerId];
      const to = c.characters[action.toPlayerId];
      if (!from || !to) return [c, 'Giocatore non trovato'];
      if (action.fromPlayerId === action.toPlayerId) return [c, 'Sorgente e destinazione coincidono'];
      const item = from.inventory.find((i) => i.id === action.itemId);
      if (!item) return [c, 'Oggetto non trovato nell\'inventario di ' + (c.players.find((p) => p.id === action.fromPlayerId)?.name ?? action.fromPlayerId)];
      c.characters[action.fromPlayerId] = removeItem(from, action.itemId);
      const r = addItem(to, { ...item, id: undefined });
      c.characters[action.toPlayerId] = r.character;
      return [c];
    }

    case 'groupAddCurrency': {
      if (!isMaster) return [c, 'Solo il master può modificare la tesoreria di gruppo'];
      c.groupCurrency = addCurrencyRaw(c.groupCurrency, action.amount);
      return [c];
    }

    case 'setTemplate': {
      if (!c.combat) return [c, 'Nessun combattimento in corso'];
      if (!isMaster && !isTurn) return [c, 'Non è il tuo turno'];
      c.combat = setTemplate(c.combat, action.template);
      return [c];
    }

    case 'clearTemplate': {
      if (!c.combat) return [c, 'Nessun combattimento in corso'];
      if (!isMaster && !isTurn) return [c, 'Non è il tuo turno'];
      c.combat = clearTemplate(c.combat);
      return [c];
    }

    case 'setCampaignNote': {
      if (!isMaster) return [c, 'Solo il master può modificare le note di sessione'];
      c.notes = action.text;
      return [c];
    }

    case 'moveToken': {
      if (!c.combat) return [c, 'Nessun combattimento in corso'];
      // master sempre; un PG può muovere il proprio token solo nel suo turno
      const ownTurn = cur !== undefined && cur.id === action.targetId && isTurn;
      if (!isMaster && !ownTurn) return [c, 'Puoi muovere solo il tuo token nel tuo turno (o sei il master)'];
      if (!c.combat.combatants.some((x) => x.id === action.targetId)) return [c, 'Combattente non trovato'];
      c.combat = moveToken(ensureMap(c.combat), action.targetId, action.x, action.y);
      return [c];
    }

    case 'setMapSize': {
      if (!isMaster) return [c, 'Solo il master può ridimensionare la mappa'];
      if (!c.combat) return [c, 'Nessun combattimento in corso'];
      c.combat = setMapSize(ensureMap(c.combat), action.cols, action.rows);
      return [c];
    }

    case 'setMapBg':
    case 'setMapGrid':
    case 'setTokenHidden':
    case 'drawStroke':
    case 'clearStrokes':
    case 'reorderCombat': {
      if (!isMaster) return [c, 'Solo il master può modificare la mappa'];
      if (!c.combat) return [c, 'Nessun combattimento in corso'];
      const cmb = ensureMap(c.combat);
      if (action.kind === 'setMapBg') c.combat = setMapBg(cmb, action.url);
      else if (action.kind === 'setMapGrid') c.combat = setMapGrid(cmb, action.gridFt, action.color);
      else if (action.kind === 'setTokenHidden') c.combat = setTokenHidden(cmb, action.tokenId, action.hidden);
      else if (action.kind === 'drawStroke') c.combat = addStroke(cmb, action.points, action.color, player.name);
      else if (action.kind === 'clearStrokes') c.combat = clearStrokes(cmb);
      else c.combat = reorderCombatants(cmb, action.from, action.to);
      return [c];
    }

    case 'pingMap': {
      if (!c.combat) return [c, 'Nessun combattimento in corso'];
      const m = ensureMap(c.combat).map!;
      const x = Math.max(0, Math.min(m.cols - 1, Math.round(action.x)));
      const y = Math.max(0, Math.min(m.rows - 1, Math.round(action.y)));
      c.combat = addPing(ensureMap(c.combat), x, y, player.name);
      return [c];
    }

    case 'setMasterNotes': {
      if (!isMaster) return [c, 'Solo il master può modificare le note private'];
      c.masterNotes = action.text.slice(0, 20000);
      return [c];
    }

    case 'saveCharacter':
    case 'deleteCharacter':
    case 'useCharacter':
    case 'deleteCampaign':
      // gestite dal chiamante (server: account su disco / file; host P2P: in memoria)
      return [c, 'Azione gestita dal chiamante: ' + action.kind];

    default:
      return [c, 'Azione sconosciuta: ' + (action as { kind: string }).kind];
  }
}
