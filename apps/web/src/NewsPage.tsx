import { NEWS } from './news.js';
import { useStore } from './store.js';
import Icon from './icons.js';
import webPkg from '../package.json';

/**
 * Pagina "Novità" navigabile: storico completo delle news (news.ts rispecchia CHANGELOG.md),
 * dalla più recente, con link al CHANGELOG su GitHub. Mostrata come overlay da App.
 */
export default function NewsPage({ onClose }: { onClose: () => void }) {
  const { t, lang } = useStore();
  const entries = [...NEWS].sort((a, b) => b.version.localeCompare(a.version, undefined, { numeric: true }));
  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal" style={{ maxWidth: 640, maxHeight: '80vh', overflow: 'auto' }} onClick={(e) => e.stopPropagation()}>
        <h2><Icon name="sparkles" size={16} /> {t('news.allTitle', 'Tutte le novità')} <span className="muted" style={{ fontSize: 12 }}>v{webPkg.version}</span></h2>
        {entries.map((n) => (
          <div key={n.version} style={{ marginBottom: 14 }}>
            <h3 style={{ margin: '8px 0 4px', fontSize: 15 }}>
              <span className="tag custom">v{n.version}</span>{' '}
              {n.date ? <span className="muted" style={{ fontWeight: 'normal', fontSize: 12 }}>{n.date}</span> : null}
            </h3>
            <ul style={{ paddingLeft: 18, margin: 0, lineHeight: 1.55 }}>
              {(lang === 'it' ? n.it : n.en).map((item, i) => <li key={i} style={{ fontSize: 13 }}>{item}</li>)}
            </ul>
          </div>
        ))}
        <div className="row" style={{ justifyContent: 'space-between', marginTop: 10 }}>
          <a href="https://github.com/Tecmat/5emanager/blob/main/CHANGELOG.md" target="_blank" rel="noreferrer" style={{ fontSize: 13 }}>
            📜 {t('news.changelog', 'CHANGELOG completo su GitHub')}
          </a>
          <button className="primary" onClick={onClose}>{t('news.close', 'Chiudi')}</button>
        </div>
      </div>
    </div>
  );
}
