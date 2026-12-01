import { useEffect, useState } from 'react';
import type { Character } from '@dnd5e/core';
import { useStore } from './store.js';
import { deleteVersion, listVersions, type SheetVersion } from './versions.js';
import { diffJson, type JsonDiff } from './diff.js';
import Icon from './icons.js';

/**
 * Card "Versioni della scheda": elenco degli snapshot persistenti (auto + manuali)
 * con ripristino ed eliminazione. L'auto-snapshot scatta al massimo 1/h dalla store,
 * prima del level-up e manualmente con il bottone.
 */
export default function VersionsCard() {
  const { char, setChar, snapshotActive, t, tf } = useStore();
  const [versions, setVersions] = useState<SheetVersion[]>([]);
  const [label, setLabel] = useState('');
  const [diffAt, setDiffAt] = useState<string | null>(null);
  if (!char) return null;

  const refresh = () => { void listVersions(char.id).then(setVersions); };
  useEffect(() => { refresh(); }, [char.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = () => {
    const l = label.trim() || new Date().toLocaleString('it-IT', { dateStyle: 'short', timeStyle: 'short' });
    snapshotActive(l);
    setLabel('');
    setTimeout(refresh, 150);
  };

  const restore = (v: SheetVersion) => {
    if (!confirm(tf('vc.restoreConfirm', 'Ripristinare la versione "{label}" ({at})? Lo stato attuale viene salvato come nuova versione "auto".', { label: v.label, at: new Date(v.at).toLocaleString('it-IT', { dateStyle: 'short', timeStyle: 'short' }) }))) return;
    setChar({ ...v.character, id: char.id, updatedAt: new Date().toISOString() } as Character);
    setTimeout(refresh, 150);
  };

  const remove = (v: SheetVersion) => {
    void deleteVersion(char.id, v.at).then(refresh);
  };

  const diffs: JsonDiff[] = diffAt
    ? diffJson(versions.find((v) => v.at === diffAt)?.character ?? {}, char)
    : [];

  return (
    <div className="card">
      <h3>{<Icon name="clock" size={14} />}{t('vc.title', '🕘 Versioni della scheda')}</h3>
      <div className="row" style={{ marginBottom: 6 }}>
        <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder={t('vc.labelPh', 'etichetta (opz.)')} style={{ width: 200 }} />
        <button onClick={save}>{t('vc.save', 'Salva versione ora')}</button>
      </div>
      {versions.length === 0 && <div className="muted">{t('vc.empty', 'Nessuna versione salvata: gli snapshot automatici appariranno qui (max 1/ora) o salva manualmente.')}</div>}
      {versions.map((v) => (
        <div key={v.at} className="row" style={{ justifyContent: 'space-between', fontSize: 13, padding: '3px 0' }}>
          <span>
            <b>{v.label}</b>{' '}
            <span className="muted">{new Date(v.at).toLocaleString('it-IT', { dateStyle: 'short', timeStyle: 'short' })}</span>{' '}
            <span className="muted">· {tf('vc.levelXp', 'liv {l} · {xp} XP', { l: v.character.classLevels?.reduce((s, c) => s + c.level, 0) ?? 1, xp: v.character.xp ?? 0 })}</span>
          </span>
          <span className="row">
            <button onClick={() => setDiffAt(diffAt === v.at ? null : v.at)} title={t('vc.diffTitle', 'Confronta questa versione con lo stato attuale (campo per campo)')}>{t('vc.diff', 'Diff')}</button>
            <button onClick={() => restore(v)} title={t('vc.restoreTitle', 'Ripristina questa versione')}>{t('vc.restore', 'Ripristina')}</button>
            <button className="danger" onClick={() => remove(v)} title={t('vc.deleteTitle', 'Elimina questa versione')}><Icon name="x" size={12} /></button>
          </span>
        </div>
      ))}
      {diffAt && (
        <div className="card" style={{ marginTop: 8, fontSize: 12 }}>
          <b>{t('vc.diffHead', 'Differenze: versione selezionata → stato attuale')}</b>
          {diffs.length === 0 && <div className="muted">{t('vc.diffNone', 'Nessuna differenza.')}</div>}
          {diffs.slice(0, 60).map((d, i) => (
            <div key={i} style={{ marginTop: 2 }}>
              <code>{d.path}</code>: <span className="error">{d.from}</span> → <span className="ok">{d.to}</span>
            </div>
          ))}
          {diffs.length > 60 && <div className="muted">… {tf('vc.diffMore', 'e altre {n} modifiche', { n: diffs.length - 60 })}</div>}
        </div>
      )}
    </div>
  );
}
