import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ABILITIES,
  addXp,
  adjustSpellSlot,
  armorClass,
  canLevelUp,
  carryingCapacity,
  damage,
  EXHAUSTION_MAX,
  exhaustionEffects,
  heal,
  initiativeBonus,
  isDead,
  levelForXp,
  logJournal,
  longRest,
  maxHp,
  duplicateCharacter,
  migrateCharacter,
  passivePerception,
  proficiencyBonus,
  recordDeathSave,
  resetDeathSaves,
  savingThrowBonus,
  setAbilityScore,
  setExhaustion,
  stabilize,
  shortRest,
  skillBonus,
  spellcastingInfoAll,
  speedOf,
  totalLevel,
  xpForLevel,
  XP_TABLE,
  type Ability,
  type Character,
} from '@dnd5e/core';
import { SKILLS } from '@dnd5e/core';
import { CONDITIONS, DEFAULT_HOUSE_RULES, addCondition, removeCondition, unlockedMechanics, type HouseRules } from '@dnd5e/core';
import { CUSTOM_KEY, useStore } from './store.js';
import { loadJSON, saveJSON } from './storage.js';
import { downloadText, exportSheetFile, parseSheetFile } from './sheetFile.js';
import { lastBackupInfo, manualBackup } from './backup.js';
import { sha256Hex } from './netStore.js';
import LevelUpDialog from './LevelUpDialog.js';
import VersionsCard from './VersionsCard.js';
import DiceRoller from './DiceRoller.js';
import { printSheet } from './pdf.js';
import { sheetToMarkdown } from './sheetMd.js';
import HpBar from './HpBar.js';
import { detectPlatform } from './update.js';
import Icon from './icons.js';
import MechTip from './MechTip.js';

import type { JournalKind } from '@dnd5e/core';
import type { IconName } from './icons.js';

const JOURNAL_KINDS: JournalKind[] = ['session', 'combat', 'note', 'reward', 'levelup', 'other'];
const JOURNAL_KIND_ICON: Record<JournalKind, IconName> = {
  session: 'clock', combat: 'swords', note: 'pencil', reward: 'star', levelup: 'sparkles', other: 'book',
};

const RULE_LABELS: [keyof HouseRules, string][] = [
  ['bypassSpellLimit', 'Ignora limite incantesimi appresi'],
  ['bypassAsiCap', 'Ignora cap 20 delle caratteristiche'],
  ['bypassAttunementLimit', 'Ignora sintonizzazione max 3'],
  ['bypassXpCheck', 'Level-up senza requisiti XP'],
  ['bypassLevelCap', 'Supera il livello 20'],
  ['bypassPrereq', 'Ignora prerequisiti di multiclasse'],
  ['maxHpDice', 'PF massimi: tutti i dadi vita al massimo'],
];

const ABILITY_IT: Record<Ability, string> = { str: 'Forza', dex: 'Destrezza', con: 'Costituzione', int: 'Intelligenza', wis: 'Saggezza', cha: 'Carisma' };

const EXH_LABELS = [
  'nessuno',
  'svantaggio alle prove di caratteristica',
  'velocità dimezzata',
  'svantaggio a attacchi e tiri salvezza',
  'PF massimi dimezzati',
  'velocità 0',
  'MORTE',
];

function fmt(n: number): string {
  return n >= 0 ? `+${n}` : `${n}`;
}

const LOCK_KEY = 'dnd5e.lock.v1';

interface LockRec {
  enabled: boolean;
  hash: string;
}

function loadLock(): LockRec {
  try {
    const r = JSON.parse(localStorage.getItem(LOCK_KEY) ?? '{}') as Partial<LockRec>;
    return { enabled: !!r.enabled, hash: r.hash ?? '' };
  } catch {
    return { enabled: false, hash: '' };
  }
}

/** mostra la data dell'ultimo backup automatico (.5ebackup) */
function BackupInfo() {
  const { tf } = useStore();
  const [info, setInfo] = useState<{ at: string } | null>(null);
  useEffect(() => { void lastBackupInfo().then(setInfo); }, []);
  if (!info) return null;
  return <span className="muted" style={{ fontSize: 11, alignSelf: 'center' }}>{tf('ov.lastBackup', 'ultimo backup: {d}', { d: new Date(info.at).toLocaleDateString('it-IT') })}</span>;
}

export default function Overview({ editing = false }: { editing?: boolean }) {
  const { reg, char, setChar, createSheet, importSheets, sheets, resetChar, reloadCustom, snapshotActive, t, tf } = useStore();
  const [lock, setLock] = useState<LockRec>(loadLock);

  const editField = <K extends keyof Character>(key: K, value: Character[K]) => {
    if (!char) return;
    setChar({ ...char, [key]: value, updatedAt: new Date().toISOString() });
  };


  const setupLock = async () => {
    const pw1 = prompt('Scegli la password locale per bloccare l\'app (min 4 caratteri):');
    if (!pw1 || pw1.length < 4) return;
    const pw2 = prompt('Ripeti la password:');
    if (pw2 !== pw1) { alert('Le password non coincidono'); return; }
    const hash = await sha256Hex(pw1);
    const rec = { enabled: true, hash };
    localStorage.setItem(LOCK_KEY, JSON.stringify(rec));
    setLock(rec);
  };

  const changeLock = async () => {
    const old = prompt('Password attuale:');
    if (!old) return;
    if ((await sha256Hex(old)) !== lock.hash) { alert('Password errata'); return; }
    await setupLock();
  };

  const disableLock = async () => {
    const old = prompt('Password attuale (per disabilitare il blocco):');
    if (!old) return;
    if ((await sha256Hex(old)) !== lock.hash) { alert('Password errata'); return; }
    const rec = { enabled: false, hash: '' };
    localStorage.setItem(LOCK_KEY, JSON.stringify(rec));
    setLock(rec);
  };
  const [showLevelUp, setShowLevelUp] = useState(false);
  const [dmg, setDmg] = useState(0);
  const [healAmt, setHealAmt] = useState(0);
  const [restDice, setRestDice] = useState(1);
  const [xpAmt, setXpAmt] = useState(300);
  const portraitRef = useRef<HTMLInputElement>(null);
  const [journalText, setJournalText] = useState('');
  const [journalKind, setJournalKind] = useState<JournalKind>('note');
  const [journalFilter, setJournalFilter] = useState<JournalKind | ''>('');

  const addJournalEntry = () => {
    const txt = journalText.trim();
    if (!txt || !char) return;
    setChar(logJournal(char, txt, journalKind));
    setJournalText('');
  };

  const uploadPortrait = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      alert(t('ov.alertImg', 'Scegli un file immagine (png, jpg, webp...)'));
      return;
    }
    const img = new Image();
    img.onload = () => {
      if (!char) return;
      const max = 256;
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      canvas.getContext('2d')!.drawImage(img, 0, 0, w, h);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
      URL.revokeObjectURL(img.src);
      setChar({ ...char, portrait: dataUrl, updatedAt: new Date().toISOString() });
    };
    img.onerror = () => alert(t('ov.alertImgBad', 'Immagine non valida'));
    img.src = URL.createObjectURL(file);
  };

  if (!char) return null;
  const level = totalLevel(char);
  const pb = proficiencyBonus(level);
  const hpMax = maxHp(char, reg);
  const hpPct = Math.max(0, Math.min(100, (char.hp.current / Math.max(1, hpMax)) * 100));
  const { ac, breakdown } = armorClass(char, reg);
  const cap = carryingCapacity(char);
  const slotLevels = Object.entries(char.spellSlots)
    .map(([k, v]) => ({ level: Number(k), ...v }))
    .filter((s) => s.level <= 9 && s.total > 0)
    .sort((a, b) => a.level - b.level);
  const race = reg.races.get(char.raceId);
  const bgName = char.background ? (reg.backgrounds.get(char.background)?.name ?? char.background) : '';
  const subrace = race?.subraces.find((s) => s.id === char.subraceId);
  const classNames = char.classLevels.map((cl) => {
    const c = reg.classes.get(cl.classId);
    const sub = cl.subclassId ? reg.subclasses.get(cl.subclassId) : undefined;
    return `${c?.name ?? cl.classId} ${cl.level}${sub ? ` (${sub.name})` : ''}`;
  });

  const xpNext = level < 20 ? xpForLevel(level + 1) : null;
  const xpProgress = xpNext ? Math.min(100, ((char.xp - xpForLevel(level)) / (xpNext - xpForLevel(level))) * 100) : 100;

  const features = useMemo(() => {
    const out: { name: string; source: string; description: string }[] = [];
    for (const cl of char.classLevels) {
      const cls = reg.classes.get(cl.classId);
      if (!cls) continue;
      for (let l = 1; l <= cl.level; l++) {
        for (const f of cls.features[l] ?? []) out.push({ name: f.name, source: `${cls.name} ${l}`, description: f.description });
      }
      const sub = cl.subclassId ? reg.subclasses.get(cl.subclassId) : undefined;
      if (sub) {
        for (let l = 1; l <= cl.level; l++) {
          for (const f of sub.features[l] ?? []) out.push({ name: f.name, source: `${sub.name} ${l}`, description: f.description });
        }
      }
    }
    return out;
  }, [char, reg]);

  const exportChar = async () => {
    const content = exportSheetFile(char);
    const name = `${char.name.replace(/\s+/g, '-').toLowerCase()}.5esheet`;
    // su desktop (Tauri/AppImage) i download via blob-anchor sono bloccati dalla WebView:
    // si salva il file con un comando Tauri (Downloads o HOME)
    if (detectPlatform() === 'desktop') {
      const { invoke } = await import('@tauri-apps/api/core');
      const p = await invoke('save_text_file', { name, content });
      alert(tf('ov.savedTo', 'Salvato in {p}', { p: String(p) }));
      return;
    }
    const blob = new Blob([content], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
  };

  const importChar = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    file.text().then((txt) => {
      const r = parseSheetFile(txt);
      if (!r.ok || !r.character) {
        alert(tf('ov.alertSheetErr', 'Scheda non valida: {msg}', { msg: r.errors.join('; ') || t('ov.alertJson', 'File JSON non valido') }));
        return;
      }
      createSheet(r.character);
    });
  };

  const exportLibrary = async () => {
    let custom: unknown = {};
    try { custom = (await loadJSON(CUSTOM_KEY)) ?? {}; } catch { /* vuoto */ }
    const data = {
      app: '5emanager', version: 1, exportedAt: new Date().toISOString(),
      sheets, custom,
    };
    const content = JSON.stringify(data, null, 2);
    if (detectPlatform() === 'desktop') {
      const { invoke } = await import('@tauri-apps/api/core');
      const p = await invoke('save_text_file', { name: '5emanager-libreria.5elib', content });
      alert(tf('ov.savedTo', 'Salvato in {p}', { p: String(p) }));
      return;
    }
    const blob = new Blob([content], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = '5emanager-libreria.5elib';
    a.click();
  };

  const importLibrary = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    file.text().then(async (txt) => {
      try {
        const d = JSON.parse(txt) as { sheets?: Character[]; custom?: Record<string, unknown[]> };
        if (!d || !Array.isArray(d.sheets)) throw new Error('formato non riconosciuto');
        importSheets(d.sheets);
        if (d.custom) {
          // merge dei contenuti custom per id
          const cur = ((await loadJSON(CUSTOM_KEY)) ?? {}) as Record<string, any[]>;
          for (const [k, arr] of Object.entries(d.custom as Record<string, any[]>)) {
            if (!Array.isArray(arr)) continue;
            const map = new Map<string, any>((cur[k] ?? []).map((x: any) => [x.id as string, x]));
            for (const x of arr) if (x && typeof x.id === 'string') map.set(x.id, x);
            cur[k] = [...map.values()];
          }
          saveJSON(CUSTOM_KEY, cur).then(() => reloadCustom());
        }
        alert(tf('ov.alertLibOk', 'Libreria importata: {n} schede{extra}.', { n: d.sheets.length, extra: d.custom ? ' + contenuti custom' : '' }));
      } catch (err) {
        alert(tf('ov.alertLibErr', 'File non valido: {msg}', { msg: (err as Error).message }));
      }
    });
  };

  return (
    <div className="grid">
      <div className="grid cols3">
        <div className="card">
          <h3>{t('ov.character', 'Personaggio')}</h3>
          <div className="row" style={{ alignItems: 'flex-start', gap: 12, marginBottom: 8 }}>
            {char.portrait
              ? <img className="portrait" src={char.portrait} alt={`Ritratto di ${char.name}`} />
              : <div className="portrait-ph">nessun<br />ritratto</div>}
            <div>
              <div className="row">
                <button onClick={() => portraitRef.current?.click()}><Icon name="camera" size={14} /> {char.portrait ? t('ov.changePortrait', 'Cambia ritratto') : t('ov.uploadPortrait', 'Carica ritratto')}</button>
                {char.portrait && (
                  <button className="danger" onClick={() => setChar({ ...char, portrait: undefined, updatedAt: new Date().toISOString() })}>{t('ov.remove', 'Rimuovi')}</button>
                )}
              </div>
              <input ref={portraitRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={uploadPortrait} />
              <div className="muted" style={{ fontSize: 11, marginTop: 4, maxWidth: 220 }}>
                {t('ov.portraitHint', 'Ridimensionata a 256px e salvata solo in questo browser.')}
              </div>
            </div>
          </div>
          {editing ? (
            <input value={char.name} onChange={(e) => editField('name', e.target.value)} style={{ fontSize: 18, fontWeight: 700 }} />
          ) : (
            <div className="big">{char.name}</div>
          )}
          {editing && (
            <div className="grid cols2" style={{ marginTop: 6 }}>
              <div>
                <label>{t('ov.background', 'Background')}</label>
                <input value={char.background ?? ''} onChange={(e) => editField('background', e.target.value || undefined)} placeholder="Background" />
              </div>
              <div>
                <label>{t('ov.alignment', 'Allineamento')}</label>
                <input value={char.alignment ?? ''} onChange={(e) => editField('alignment', e.target.value || undefined)} placeholder="Allineamento" />
              </div>
            </div>
          )}
          <div className="muted">{[bgName, race?.name, subrace ? `(${subrace.name})` : '', classNames.join(' / ')].filter(Boolean).join(' · ')}</div>
          {editing && (
            <div style={{ marginTop: 6 }}>
              <label>{t('ov.notes', 'Note')}</label>
              <textarea rows={2} value={char.notes ?? ''} onChange={(e) => editField('notes', e.target.value)} style={{ width: '100%' }} />
            </div>
          )}
          <div className="row" style={{ marginTop: 8 }}>
            <span className="tag">{tf('ov.level', 'Livello {n}', { n: level })}</span>
            {editing ? (
              <span className="tag row" style={{ gap: 4 }}>
                PF <input type="number" value={char.hp.current} onChange={(e) => setChar({ ...char, hp: { ...char.hp, current: Math.max(0, Number(e.target.value)) }, updatedAt: new Date().toISOString() })} style={{ width: 56 }} />/{hpMax}
              </span>
            ) : (
              <span className="tag">{tf('ov.hp', 'PF {cur}/{max}{temp}', { cur: char.hp.current, max: hpMax, temp: char.hp.temp > 0 ? ` (+${char.hp.temp} temp)` : '' })} <MechTip k="hp" /></span>
            )}
            <span className="tag">{tf('ov.ac', 'CA {ac}', { ac })} <MechTip k="ca" /></span>
            <span className="tag">{tf('ov.initiative', 'Iniziativa {v}', { v: fmt(initiativeBonus(char)) })} <MechTip k="init" /></span>
            <span className="tag">{tf('ov.passivePerception', 'Percezione passiva {v}', { v: passivePerception(char) })}</span>
            <span className="tag">{tf('ov.profBonus', 'Bonus proficiency {v}', { v: fmt(pb) })}</span>
            <button
              className={`tag ${char.inspiration ? 'custom' : ''}`}
              style={{ cursor: 'pointer', background: 'var(--panel2)', color: 'inherit', border: '1px solid var(--border)' }}
              onClick={() => setChar({ ...char, inspiration: !char.inspiration, updatedAt: new Date().toISOString() })}
              title={t('ov.inspTitle', 'Attiva/disattiva ispirazione')}
            >
              <Icon name="star" size={13} /> {char.inspiration ? t('ov.inspirationOn', 'Ispirazione attiva') : t('ov.inspiration', 'Ispirazione')}
            </button>
          </div>
          <div className={`hpbar${hpPct <= 25 ? ' low' : ''}`} style={{ marginTop: 8 }} title={tf('ov.hp', 'PF {cur}/{max}{temp}', { cur: char.hp.current, max: hpMax, temp: char.hp.temp > 0 ? ` (+${char.hp.temp} temp)` : '' })}>
            <div style={{ width: `${hpPct}%` }} />
            {char.hp.temp > 0 && (
              <div
                className="hpbar-temp"
                style={{ width: `${Math.max(0, Math.min(100, ((char.hp.current + char.hp.temp) / Math.max(1, hpMax)) * 100) - hpPct)}%` }}
              />
            )}
          </div>
          <div className="muted" style={{ marginTop: 6 }} title={breakdown.join('\n')}>CA: {breakdown.join(' · ')}</div>
          {spellcastingInfoAll(char, reg).length > 0 && (
            <div className="row" style={{ marginTop: 6 }}>
              {spellcastingInfoAll(char, reg).map((si) => (
                <span key={si.classId} className="tag" title={tf('ov.spellTagTitle', 'Incantesimi di {cls} (caratteristica {ab})', { cls: reg.classes.get(si.classId)?.name ?? si.classId, ab: si.ability.toUpperCase() })}>
                  {<Icon name="wand" size={14} />}{tf('ov.spellTag', '🔮 {cls}: attacco {atk} · CD {dc}', { cls: reg.classes.get(si.classId)?.name ?? si.classId, atk: fmt(si.attackBonus), dc: si.saveDC })} <MechTip k="cd" />
                </span>
              ))}
            </div>
          )}
          {slotLevels.length > 0 && (
            <div className="row" style={{ marginTop: 6, flexWrap: 'wrap', gap: 6 }}>
              <span className="muted">{t('ov.slots', 'Slot:')}</span>
              {slotLevels.map((s) => (
                <span key={s.level} className="tag">
                  {s.level}° {s.total - s.used}/{s.total}
                  <button style={{ marginLeft: 4 }} aria-label={tf('sp.regainSlot', 'Recupera uno slot di {n}° livello', { n: s.level })} title={tf('sp.regainSlot', 'Recupera uno slot di {n}° livello', { n: s.level })} disabled={s.used <= 0} onClick={() => setChar(adjustSpellSlot(char, s.level, -1))}>−</button>
                  <button aria-label={tf('sp.spendSlot', 'Spendi uno slot di {n}° livello', { n: s.level })} title={tf('sp.spendSlot', 'Spendi uno slot di {n}° livello', { n: s.level })} disabled={s.used >= s.total} onClick={() => setChar(adjustSpellSlot(char, s.level, +1))}>+</button>
                </span>
              ))}
            </div>
          )}
          <div className="row" style={{ marginTop: 6 }}>
            <label style={{ margin: 0 }}>{t('ov.exhaustion', 'Esaurimento')}</label>
            <select value={char.exhaustion ?? 0} onChange={(e) => setChar(setExhaustion(char, Number(e.target.value)))} style={{ width: 'auto' }}>
              {Array.from({ length: EXHAUSTION_MAX + 1 }).map((_, l) => <option key={l} value={l}>{l === 0 ? t('ov.exhNone', '—') : tf('ov.exhLevel', 'liv {n}', { n: l })}</option>)}
            </select>
            <span className="muted">{t('exh.' + Math.min(EXHAUSTION_MAX, char.exhaustion ?? 0), EXH_LABELS[Math.min(EXHAUSTION_MAX, char.exhaustion ?? 0)])}</span>
            <span className="tag">{tf('ov.speed', 'Velocità {v}', { v: speedOf(char, reg) })}</span>
          </div>
          {char.hp.current <= 0 && (
            <div className="row" style={{ marginTop: 8 }}>
              <b>{t('ov.deathSaves', 'Tiri della morte')}</b>
              {[0, 1, 2].map((i) => (
                <button key={'s' + i} className={i < (char.deathSaves?.successes ?? 0) ? 'primary' : ''} onClick={() => setChar(recordDeathSave(char, true))} title={t('ov.deathSuccess', 'Successo')}><Icon name="check" size={14} /></button>
              ))}
              {[0, 1, 2].map((i) => (
                <button key={'f' + i} className="danger" style={{ opacity: i < (char.deathSaves?.failures ?? 0) ? 1 : 0.45 }} onClick={() => setChar(recordDeathSave(char, false))} title={t('ov.deathFail', 'Fallimento')}><Icon name="x" size={14} /></button>
              ))}
              <button onClick={() => setChar(stabilize(char))} title={t('ov.stabilizeTitle', 'Azzera i tiri della morte; il PG resta a 0 PF e incosciente')}>
                <Icon name="heart" size={14} /> {t('ov.stabilize', 'Stabilizza')}
              </button>
              <button onClick={() => setChar(resetDeathSaves(char))} title={t('ov.resetDSTitle', 'Azzera successi e fallimenti dei tiri della morte')}>
                <Icon name="refresh" size={13} /> {t('ov.resetDS', 'Reset')}
              </button>
              {isDead(char) ? <span className="error">{<Icon name="skull" size={14} />}{t('ov.dead', '💀 morto')}</span> : <span className="muted">{t('ov.deathHint', '3 ✓ = risveglio a 1 PF · 3 ✗ = morto')}</span>}
            </div>
          )}
          <div className="row" style={{ marginTop: 10 }}>
            <input type="number" style={{ width: 70 }} value={dmg} onChange={(e) => setDmg(Number(e.target.value))} />
            <button onClick={() => setChar(damage(char, dmg))}>{t('ov.damage', 'Danni')}</button>
            <input type="number" style={{ width: 70 }} value={healAmt} onChange={(e) => setHealAmt(Number(e.target.value))} />
            <button onClick={() => setChar(heal(char, healAmt, hpMax))}>{t('ov.heal', 'Cura')}</button>
            <button onClick={() => setChar(longRest(char, reg))}>{t('ov.longRest', 'Riposo lungo')}</button>
          </div>
          <div className="row" style={{ marginTop: 6 }}>
            <input type="number" min={0} max={Math.max(1, level)} title={t('ov.restDiceTitle', 'Dadi vita da spendere (max = livello)')} style={{ width: 60 }} value={restDice} onChange={(e) => setRestDice(Number(e.target.value))} />
            <button
              title={t('ov.shortRestTitle', 'Riposo breve: spendi dadi vita e curati del tiro + mod Cos per dado')}
              onClick={() => setChar(shortRest(char, reg, restDice).character)}
            >
              {t('ov.shortRest', 'Riposo breve')}
            </button>
            <span className="muted" style={{ fontSize: 12 }}>{tf('ov.hitDice', 'dadi vita: {n} disponibili', { n: Math.max(0, level - 0) })}</span>
          </div>
        </div>

        <div className="card">
          <h3>{t('ov.xp', 'Esperienza')}</h3>
          <div className="row">
            {editing ? (
              <span className="row">
                <input type="number" value={char.xp} onChange={(e) => editField('xp', Math.max(0, Number(e.target.value)))} style={{ width: 90 }} />
                <span className="big">XP</span>
              </span>
            ) : (
              <span className="big">{tf('ov.xpBig', '{n} XP', { n: char.xp })}</span>
            )}
            <span className="muted">{tf('ov.xpLevelLine', 'livello {l}{next}', { l: level, next: xpNext ? tf('ov.xpNext', ' / {n} XP', { n: xpNext }) : t('ov.xpMax', ' (max)') })}</span>
          </div>
          <div className="xpbar"><div style={{ width: `${xpProgress}%` }} /></div>
          <div className="row" style={{ marginTop: 8 }}>
            <input type="number" style={{ width: 90 }} value={xpAmt} onChange={(e) => setXpAmt(Number(e.target.value))} />
            <button onClick={() => setChar(addXp(char, xpAmt))}>{t('ov.addXp', 'Aggiungi XP')}</button>
            <button className="primary" disabled={!canLevelUp(char)} onClick={() => { snapshotActive(t('ov.beforeLevelUp', 'prima del level-up')); setShowLevelUp(true); }}>
              {t('ov.levelUp', 'Sali di livello')}
            </button>
          </div>
          {!canLevelUp(char) && level < 20 && <div className="muted">{tf('ov.needMoreXp', 'Servono {n} XP in più.', { n: xpForLevel(level + 1) - char.xp })}</div>}
          <div className="muted">{tf('ov.xpFromLevel', 'Livello da XP: {n}', { n: levelForXp(char.xp) })}</div>
        </div>

        <div className="card">
          <h3>{t('ov.abilities', 'Caratteristiche')}</h3>
          <div className="grid" style={{ gridTemplateColumns: 'repeat(6, 1fr)' }}>
            {ABILITIES.map((ab) => (
              <div key={ab} className="abil">
                <div className="muted" style={{ fontSize: 10 }}>{ABILITY_IT[ab]}</div>
                {editing ? (
                  <input
                    type="number" min={1} max={30}
                    className="score" style={{ width: 52, textAlign: 'center' }}
                    value={char.abilityScores[ab]}
                    onChange={(e) => setChar(setAbilityScore(char, ab, Math.max(1, Math.min(30, Number(e.target.value))), 'edit'))}
                  />
                ) : (
                  <div className="score">{char.abilityScores[ab]}</div>
                )}
                <div className="mod">{fmt(Math.floor((char.abilityScores[ab] - 10) / 2))}</div>
              </div>
            ))}
          </div>
          {(char.abilityHistory?.length ?? 0) > 0 && (
            <details style={{ marginTop: 8 }}>
              <summary className="muted">{tf('ov.abilityHistory', 'Storico modifiche caratteristiche ({n})', { n: char.abilityHistory!.length })}</summary>
              <table style={{ marginTop: 6 }}>
                <tbody>
                  {[...char.abilityHistory!].reverse().map((h, i) => (
                    <tr key={i}>
                      <td className="muted" style={{ whiteSpace: 'nowrap' }}>{new Date(h.at).toLocaleString()}</td>
                      <td>{ABILITY_IT[h.ability]}</td>
                      <td><b>{h.from} → {h.to}</b></td>
                      <td className="muted">{h.cause}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          )}
        </div>
      </div>

      <div className="grid cols2">
        <div className="card">
          <h3>{t('ov.saves', 'Tiri Salvezza')}</h3>
          <table>
            <tbody>
              {ABILITIES.map((ab) => (
                <tr key={ab}>
                  <td>{ABILITY_IT[ab]}</td>
                  <td><b>{fmt(savingThrowBonus(char, ab, reg))}</b></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="card">
          <h3>{t('ov.skills', 'Abilità')}</h3>
          <table>
            <tbody>
              {SKILLS.map((s) => {
                const b = skillBonus(char, s.id);
                const prof = char.proficiency.skills.includes(s.id);
                const exp = char.proficiency.expertise.includes(s.id);
                return (
                  <tr key={s.id}>
                    <td>{s.name} <span className="muted">({s.ability})</span></td>
                    <td><b>{fmt(b)}</b> {exp && <span className="tag custom">{t('ov.expertise', 'espertise')}</span>}{prof && !exp && <span className="tag">{t('ov.prof', 'prof')}</span>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid cols2">
        <div className="card">
          <h3>{t('ov.details', 'Dettagli PG')}</h3>
          {char.background && reg.backgrounds.get(char.background) && (
            <div style={{ marginBottom: 8 }}>
              <b>{t('ov.backgroundFeature', 'Tratto di background')}: {reg.backgrounds.get(char.background)!.feature.name}</b>
              <div className="muted" style={{ fontSize: 12 }}>{reg.backgrounds.get(char.background)!.feature.description}</div>
            </div>
          )}
          <div className="grid cols2">
            <div>
              <label>{t('ov.traits', 'Tratti di personalità')}</label>
              <input value={char.personality?.traits ?? ''} onChange={(e) => setChar({ ...char, personality: { ...char.personality, traits: e.target.value }, updatedAt: new Date().toISOString() })} disabled={!editing} />
            </div>
            <div>
              <label>{t('ov.ideals', 'Ideali')}</label>
              <input value={char.personality?.ideals ?? ''} onChange={(e) => setChar({ ...char, personality: { ...char.personality, ideals: e.target.value }, updatedAt: new Date().toISOString() })} disabled={!editing} />
            </div>
            <div>
              <label>{t('ov.bonds', 'Legami')}</label>
              <input value={char.personality?.bonds ?? ''} onChange={(e) => setChar({ ...char, personality: { ...char.personality, bonds: e.target.value }, updatedAt: new Date().toISOString() })} disabled={!editing} />
            </div>
            <div>
              <label>{t('ov.flaws', 'Difetti')}</label>
              <input value={char.personality?.flaws ?? ''} onChange={(e) => setChar({ ...char, personality: { ...char.personality, flaws: e.target.value }, updatedAt: new Date().toISOString() })} disabled={!editing} />
            </div>
          </div>
        </div>
        <div className="card">
          <h3>{t('ov.sensesSpeeds', 'Sensi, velocità e resistenze')}</h3>
          <div className="row" style={{ gap: 6, marginBottom: 6 }}>
            <span className="tag">{tf('ov.speedBase', 'Velocità {v} ft', { v: speedOf(char, reg) })}</span>
            {(['fly', 'swim', 'climb'] as const).map((k) => char.speeds?.[k] !== undefined && (
              <span key={k} className="tag custom">{t('ov.speed.' + k, k)} {char.speeds[k]} ft</span>
            ))}
            {(['darkvision', 'blindsight', 'tremorsense', 'truesight'] as const).map((k) => char.senses?.[k] !== undefined && (
              <span key={k} className="tag custom">{t('ov.sense.' + k, k)} {char.senses[k]} ft</span>
            ))}
          </div>
          {(char.damageResistances?.length || char.damageVulnerabilities?.length || char.damageImmunities?.length || char.conditionImmunities?.length) ? (
            <div className="row" style={{ gap: 6 }}>
              {(char.damageResistances ?? []).map((d) => <span key={'r' + d} className="tag">{t('ov.res', 'resistenza')} {d}</span>)}
              {(char.damageVulnerabilities ?? []).map((d) => <span key={'v' + d} className="tag" style={{ borderColor: 'var(--warn)' }}>{t('ov.vuln', 'vulnerabilità')} {d}</span>)}
              {(char.damageImmunities ?? []).map((d) => <span key={'i' + d} className="tag custom">{t('ov.imm', 'immunità')} {d}</span>)}
              {(char.conditionImmunities ?? []).map((d) => <span key={'c' + d} className="tag custom">{t('ov.condImm', 'imm. cond.')} {d}</span>)}
            </div>
          ) : (
            <div className="muted">{t('ov.noSenses', 'Nessun senso speciale o resistenza registrata.')}</div>
          )}
          {editing && (
            <div className="grid cols2" style={{ marginTop: 8 }}>
              <div>
                <label>{t('ov.editRes', 'Resistenze al danno (separate da virgola)')}</label>
                <input value={(char.damageResistances ?? []).join(', ')} onChange={(e) => setChar({ ...char, damageResistances: e.target.value.split(',').map((s) => s.trim()).filter(Boolean), updatedAt: new Date().toISOString() })} />
              </div>
              <div>
                <label>{t('ov.editVuln', 'Vulnerabilità al danno (separate da virgola)')}</label>
                <input value={(char.damageVulnerabilities ?? []).join(', ')} onChange={(e) => setChar({ ...char, damageVulnerabilities: e.target.value.split(',').map((s) => s.trim()).filter(Boolean), updatedAt: new Date().toISOString() })} />
              </div>
              <div>
                <label>{t('ov.editImm', 'Immunità al danno (separate da virgola)')}</label>
                <input value={(char.damageImmunities ?? []).join(', ')} onChange={(e) => setChar({ ...char, damageImmunities: e.target.value.split(',').map((s) => s.trim()).filter(Boolean), updatedAt: new Date().toISOString() })} />
              </div>
              <div>
                <label>{t('ov.editCondImm', 'Immunità alle condizioni (separate da virgola)')}</label>
                <input value={(char.conditionImmunities ?? []).join(', ')} onChange={(e) => setChar({ ...char, conditionImmunities: e.target.value.split(',').map((s) => s.trim()).filter(Boolean), updatedAt: new Date().toISOString() })} />
              </div>
              <div>
                <label>{t('ov.editSpeeds', 'Velocità alternativa fly/swim/climb (ft, es. "60/0/30")')}</label>
                <input
                  value={`${char.speeds?.fly ?? ''}/${char.speeds?.swim ?? ''}/${char.speeds?.climb ?? ''}`}
                  onChange={(e) => {
                    const [f, s, c] = e.target.value.split('/');
                    const speeds = { fly: f ? Number(f) : undefined, swim: s ? Number(s) : undefined, climb: c ? Number(c) : undefined };
                    setChar({ ...char, speeds, updatedAt: new Date().toISOString() });
                  }}
                />
              </div>
              <div>
                <label>{t('ov.editSenses', 'Sensi darkvision/blindsight/tremorsense/truesight (ft, es. "60/0/0/0")')}</label>
                <input
                  value={`${char.senses?.darkvision ?? ''}/${char.senses?.blindsight ?? ''}/${char.senses?.tremorsense ?? ''}/${char.senses?.truesight ?? ''}`}
                  onChange={(e) => {
                    const [d, b, tr, t] = e.target.value.split('/');
                    const senses = { darkvision: d ? Number(d) : undefined, blindsight: b ? Number(b) : undefined, tremorsense: tr ? Number(tr) : undefined, truesight: t ? Number(t) : undefined };
                    setChar({ ...char, senses, updatedAt: new Date().toISOString() });
                  }}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="grid cols2">
        <DiceRoller />
        <div className="card">
<h3>{<Icon name="warn" size={14} />}{t('ov.conditions', '🧸 Condizioni attive')}</h3>
          <div>
            {CONDITIONS.map((c) => {
              const on = char.conditions.includes(c.id);
              return (
                <span
                  key={c.id}
                  className={`tag ${on ? 'custom' : ''}`}
                  style={{ cursor: 'pointer' }}
                  title={c.description}
                  onClick={() => setChar(on ? removeCondition(char, c.id) : addCondition(char, c.id))}
                >
                  {c.name}
                </span>
              );
            })}
          </div>
          <div className="muted" style={{ marginTop: 6 }}>{t('ov.conditionsHint', 'Clicca per aggiungere/rimuovere. Le condizioni con svantaggio (avvelenato, spaventato, prono...) sono annotate nel tira-dado.')}</div>
        </div>
      </div>

      <div className="grid cols2">
        <div className="card">
          <h3>{<Icon name="gear" size={14} />}{t('ov.houseRules', '⚙️ Selettore regole (house-rules: eludi le regole)')}</h3>
          {RULE_LABELS.map(([key, label]) => (
            <div key={key}>
              <label style={{ margin: '6px 0 0', color: 'var(--text)' }}>
                <input
                  type="checkbox"
                  checked={char.houseRules?.[key] ?? false}
                  onChange={() => setChar({ ...char, houseRules: { ...DEFAULT_HOUSE_RULES, ...char.houseRules, [key]: !(char.houseRules?.[key] ?? false) }, updatedAt: new Date().toISOString() })}
                  style={{ width: 'auto', marginRight: 6 }}
                />
                {t('hr.' + key, label)}
              </label>
            </div>
          ))}
          <div className="muted" style={{ marginTop: 8 }}>{t('ov.houseRulesHint', 'Utile per testare o per campagne con regole della casa.')}</div>
        </div>
        <div className="card">
          <h3>{<Icon name="lock" size={14} />}{t('ov.mechanics', '🍓 Meccaniche sbloccate (scalano col livello)')}</h3>
          {unlockedMechanics(char, reg).length === 0 && <div className="muted">Nessuna.</div>}
          {unlockedMechanics(char, reg).map((m) => (
            <div key={m.id} style={{ marginBottom: 6 }}>
              <b>{m.name}</b> <span className="muted">— {m.source}</span>
              <div className="muted">{m.detail}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="grid cols2">
        <div className="card">
          <h3>{t('ov.features', 'Privilegi e talenti')}</h3>
          {features.length === 0 && <div className="muted">{t('ov.none', 'Nessuno.')}</div>}
          {features.map((f, i) => (
            <details key={i}>
              <summary>{f.name} <span className="muted">— {f.source}</span></summary>
              <div className="muted" style={{ padding: '4px 0 6px' }}>{f.description}</div>
            </details>
          ))}
          {char.feats.length > 0 && (
            <div style={{ marginTop: 6 }}>
              {char.feats.map((f) => {
                const feat = reg.feats.get(f);
                return <span key={f} className="tag custom">{feat?.name ?? f}</span>;
              })}
            </div>
          )}
        </div>
        <div className="card">
          <h3>{t('ov.carrying', 'Portata e altro')}</h3>
          <div className="muted">{tf('ov.carryCap', 'Capacità di carico: {n} libbre (impedito {a}, pesante {b}, trascina {c})', { n: cap.normal, a: cap.encumbered, b: cap.heavyLoad, c: cap.pushDrag })}</div>
          <div className="row" style={{ marginTop: 12 }}>
            <button onClick={exportChar}>{t('ov.exportJson', 'Esporta JSON')}</button>
            <label style={{ margin: 0, width: 'auto' }} className="row">
              <input type="file" accept=".5esheet,.json,application/json" onChange={importChar} style={{ width: 'auto' }} /> {t('ov.import', 'Importa')}
            </label>
            <button className="danger" onClick={() => { if (confirm(t('ov.deleteConfirm', 'Eliminare questa scheda?'))) resetChar(); }}>{t('ov.deleteSheet', 'Elimina scheda')}</button>
          </div>
          <div className="row" style={{ marginTop: 8 }}>
            <button onClick={async () => {
              let custom: unknown = {};
              try { custom = (await loadJSON(CUSTOM_KEY)) ?? {}; } catch { /* vuoto */ }
              await manualBackup(sheets, custom as never);
            }} title={t('ov.backupTitle', 'Backup completo (schede + custom) in un file .5ebackup; viene fatto automaticamente ogni 7 giorni')}>{<Icon name="save" size={14} />}{t('ov.backup', 'Backup .5ebackup')}</button>
            <BackupInfo />
            <button onClick={exportLibrary} title={t('ov.exportLibTitle', 'Tutte le schede + i contenuti custom in un file')}>{<Icon name="bag" size={14} />}{tf('ov.exportLib', '📦 Esporta libreria ({n} schede)', { n: sheets.length })}</button>
            <label style={{ margin: 0, width: 'auto' }} className="row">
              <input type="file" accept=".5elib,.json,application/json" onChange={importLibrary} style={{ width: 'auto' }} /> {t('ov.importLib', 'Importa libreria')}
            </label>
          </div>
          <div className="row" style={{ marginTop: 8, flexWrap: 'wrap' }}>
            <button onClick={() => printSheet(char, reg)} title={t('ov.exportPdfTitle', 'Apre una versione stampabile della scheda: dal browser usa Ctrl+P → Salva come PDF')}>{<Icon name="scroll" size={14} />}{t('ov.exportPdf', 'Esporta PDF')}</button>
            <button
              onClick={() => {
                const blob = new Blob([sheetToMarkdown(char, reg)], { type: 'text/markdown' });
                const a = document.createElement('a');
                a.href = URL.createObjectURL(blob);
                a.download = `${char.name.replace(/\s+/g, '-')}.md`;
                a.click();
              }}
              title={t('ov.exportMdTitle', 'Esporta questa scheda come Markdown (statistiche, incantesimi, inventario, diario)')}
            >
              <Icon name="book" size={14} /> {t('ov.exportMd', 'Esporta Markdown')}
            </button>
            <button
              onClick={() => {
                const blob = new Blob([JSON.stringify(migrateCharacter(char), null, 2)], { type: 'application/json' });
                const a = document.createElement('a');
                a.href = URL.createObjectURL(blob);
                a.download = `${char.name.replace(/\s+/g, '-')}.json`;
                a.click();
              }}
              title={t('ov.exportJsonTitle', 'Esporta questa scheda come file JSON (reimportabile con "Importa")')}
            >
              <Icon name="save" size={14} /> {t('ov.exportJson', 'Esporta JSON')}
            </button>
            <button
              onClick={() => createSheet(duplicateCharacter(char))}
              title={t('ov.dupTitle', 'Crea una copia di questa scheda (nuovo id, nome + "(copia)") e la apre')}
            >
              <Icon name="plus" size={14} /> {t('ov.dup', 'Duplica scheda')}
            </button>
          </div>
          <div className="row" style={{ marginTop: 8 }}>
            {!lock.enabled ? (
              <button onClick={setupLock} title={t('ov.lockSetTitle', "Richiedi una password locale all'apertura dell'app (protegge le schede offline)")}>{<Icon name="lock" size={14} />}{t('ov.lockSet', '🔐 Imposta blocco app')}</button>
            ) : (
              <>
                <span className="tag custom">{<Icon name="lock" size={14} />}{t('ov.lockOn', '🔐 blocco app attivo')}</span>
                <button onClick={changeLock}>{t('ov.lockChange', 'Cambia password')}</button>
                <button className="danger" onClick={disableLock}>{t('ov.lockOff', 'Disabilita blocco')}</button>
              </>
            )}
          </div>
          <div className="muted" style={{ marginTop: 4 }}>{t('ov.lockHint', "Il blocco app è una password SOLO locale (hash salvato in questo browser): protegge le schede offline su questo dispositivo, non ha niente a che fare con l'account server.")}</div>
        </div>
      </div>

      <div className="card" style={{ marginTop: 12 }}>
        <h3>{<Icon name="book" size={14} />}{t('ov.journal', '📖 Diario di sessione')}</h3>
        <div className="row" style={{ marginBottom: 8 }}>
          <select value={journalKind} onChange={(e) => setJournalKind(e.target.value as JournalKind)} title={t('ov.journalKind', 'Tipo di voce')}>
            {JOURNAL_KINDS.map((k) => <option key={k} value={k}>{t(`jk.${k}`, k)}</option>)}
          </select>
          <input
            value={journalText}
            onChange={(e) => setJournalText(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') addJournalEntry(); }}
            placeholder={t('ov.journalPh', 'Aggiungi una nota (ricompensa, indizio, evento...)')}
            style={{ flex: 1 }}
          />
          <button onClick={addJournalEntry} disabled={!journalText.trim()}>{t('ov.journalAdd', 'Aggiungi')}</button>
        </div>
        <div className="row" style={{ marginBottom: 6, alignItems: 'center' }}>
          <span className="muted" style={{ fontSize: 12 }}>{t('ov.journalFilter', 'Filtra:')}</span>
          <select value={journalFilter} onChange={(e) => setJournalFilter(e.target.value as JournalKind | '')} style={{ width: 130 }}>
            <option value="">{t('ov.journalAll', 'Tutte')}</option>
            {JOURNAL_KINDS.map((k) => <option key={k} value={k}>{t(`jk.${k}`, k)}</option>)}
          </select>
        </div>
        <div style={{ maxHeight: 260, overflow: 'auto', fontSize: 13 }}>
          {(char.journal ?? []).length === 0 && (
            <div className="muted">{t('ov.journalEmpty', 'Ancora nessuna voce: XP, danni, cure, tiri della morte, level-up e incantesimi lanciati vengono registrati automaticamente.')}</div>
          )}
          {(char.journal ?? []).filter((j) => !journalFilter || (j.kind ?? 'other') === journalFilter).slice().reverse().map((j, i) => {
            const kind = j.kind ?? 'other';
            return (
              <div key={i} style={{ padding: '3px 0', borderBottom: '1px solid var(--border)' }}>
                <span className="muted">{new Date(j.at).toLocaleString('it-IT')}</span>{' '}
                <span className="tag custom" style={{ fontSize: 11, marginRight: 6 }} title={t(`jk.${kind}`, kind)}>
                  <Icon name={JOURNAL_KIND_ICON[kind] ?? 'book'} size={11} /> {t(`jk.${kind}`, kind)}
                </span>
                {j.text}
              </div>
            );
          })}
        </div>
      </div>

      <div style={{ marginTop: 12 }}>
        <VersionsCard />
      </div>

      {showLevelUp && <LevelUpDialog onClose={() => setShowLevelUp(false)} />}
    </div>
  );
}

export { XP_TABLE };
