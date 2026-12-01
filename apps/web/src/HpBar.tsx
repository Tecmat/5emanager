import { hpColor, hpRatio } from './hp.js';

/** barra PF colorata (verde→giallo→rosso) sotto il valore dei PF */
export default function HpBar({ current, max, width = 70 }: { current: number; max: number; width?: number }) {
  const r = hpRatio(current, max);
  return (
    <div
      style={{ width, height: 6, borderRadius: 3, background: 'var(--border)', overflow: 'hidden', marginTop: 2 }}
      role="progressbar" aria-valuenow={current} aria-valuemin={0} aria-valuemax={max} aria-label="Punti ferita"
    >
      <div style={{ width: `${r * 100}%`, height: '100%', background: hpColor(r), transition: 'width .2s' }} />
    </div>
  );
}
