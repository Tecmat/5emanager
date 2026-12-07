import { hpColor, hpRatio } from './hp.js';

/**
 * Barra PF colorata (verde→giallo→rosso) sotto il valore dei PF.
 * Il segmento `temp` (PF temporanei, colore accent2) si affianca oltre i PF attuali,
 * cappato al 100% della barra.
 */
export default function HpBar({ current, max, temp = 0, width = 70 }: { current: number; max: number; temp?: number; width?: number }) {
  const r = hpRatio(current, max);
  const t = Math.max(0, Math.min(1, temp / Math.max(1, max)));
  const tempW = Math.min(1, r + t) - r;
  return (
    <div
      style={{ display: 'flex', width, height: 6, borderRadius: 3, background: 'var(--border)', overflow: 'hidden', marginTop: 2 }}
      role="progressbar" aria-valuenow={current} aria-valuemin={0} aria-valuemax={max} aria-label={temp > 0 ? `Punti ferita ${current} di ${max} più ${temp} temporanei` : 'Punti ferita'}
    >
      <div style={{ width: `${r * 100}%`, height: '100%', background: hpColor(r), transition: 'width .2s' }} />
      {temp > 0 && <div className="hpbar-temp" style={{ width: `${tempW * 100}%`, height: '100%', background: 'var(--accent2)', transition: 'width .2s' }} />}
    </div>
  );
}
