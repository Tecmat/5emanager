import { useState } from 'react';
import type { CombatState } from '@dnd5e/core';
import { useStore } from './store.js';
import Icon from './icons.js';

/**
 * Log del combattimento (voci testuali) + storico dei tiri (rollHistory):
 * mostra gli ultimi 30 eventi e gli ultimi 30 tiri in ordine cronologico inverso.
 * Usato sia nel Combattimento locale (CombatTab) sia in Campagna online.
 */
export default function CombatLog({ combat }: { combat: CombatState }) {
  const { t, tf } = useStore();
  const [rollFilter, setRollFilter] = useState<'all' | 'attack' | 'damage' | 'initiative'>('all');
  const allRolls = combat.rollHistory ?? [];
  const rolls = rollFilter === 'all' ? allRolls : allRolls.filter((r) => r.kind === rollFilter);
  return (
    <div className="card">
      <h3>{<Icon name="scroll" size={14} />}{t('cg.log', '📜 Log')}</h3>
      <div style={{ maxHeight: 220, overflow: 'auto', fontSize: 12 }}>
        {[...combat.log].reverse().slice(0, 30).map((l, i) => <div key={i} className="muted">{l}</div>)}
      </div>
      {rolls.length > 0 && (
        <>
          <h3 style={{ marginTop: 10 }}>{<Icon name="dice" size={14} />}{t('cl.rolls', 'Tiri')} <span className="muted" style={{ fontSize: 11 }}>({tf('cl.roundN', 'round {n}', { n: combat.round })})</span></h3>
          <div className="row" style={{ marginBottom: 4, gap: 4 }}>
            {(['all', 'attack', 'damage', 'initiative'] as const).map((f) => (
              <button key={f} className={rollFilter === f ? 'seg active' : 'seg'} style={{ fontSize: 11, padding: '1px 8px' }}
                onClick={() => setRollFilter(f)}>
                {t(`cl.f.${f}`, f)}
              </button>
            ))}
          </div>
          <div style={{ maxHeight: 180, overflow: 'auto', fontSize: 12 }}>
            {[...rolls].reverse().slice(0, 30).map((r, i) => (
              <div key={i} className="muted">
                <b style={{ color: 'var(--text)' }}>{r.total}</b>{' '}
                {r.kind === 'initiative' ? (
                  <>{r.actor}: {r.expr} = {r.total}</>
                ) : (
                  <>
                    {r.actor}{r.target ? ` → ${r.target}` : ''}: {r.expr} → [{r.rolls.join(', ')}] = {r.total}
                    {r.kind === 'attack' && r.hit === false && <> · {t('cl.miss', 'mancato')}</>}
                    {r.crit && <> · <span className="tag custom"><Icon name="star" size={12} /> {t('cl.crit', 'critico')}</span></>}
                  </>
                )}
                <span style={{ opacity: 0.6 }}> · {tf('cl.roundShort', 'r{n}', { n: r.round })}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
