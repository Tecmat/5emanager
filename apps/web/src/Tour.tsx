import { useStore } from './store.js';
import type { Page } from './tabs.js';

export const TOUR_KEY = 'dnd5e.tour.v1';

/**
 * Tour guidato al primo avvio: un passo per pagina principale (+ la scheda se c'è).
 * Mostrato una sola volta (chiave TOUR_KEY); "Salta" chiude definitivamente.
 */
export default function Tour({
  pages,
  step,
  onNext,
  onSkip,
}: {
  pages: Page[];
  step: number;
  onNext: () => void;
  onSkip: () => void;
}) {
  const { t, tf } = useStore();
  const page = pages[step];
  if (!page) return null;
  return (
    <div
      role="dialog"
      aria-label={t('tour.title', 'Tour guidato')}
      style={{
        position: 'fixed', left: 12, right: 12, bottom: 'calc(12px + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))', zIndex: 90,
        maxWidth: 520, margin: '0 auto', padding: '12px 14px',
        background: 'var(--panel2)', border: '1px solid var(--accent)', borderRadius: 12,
        boxShadow: '0 10px 30px rgba(0,0,0,.45)',
      }}
    >
      <div style={{ fontSize: 13, marginBottom: 8 }}>
        <b>{t('tour.title', 'Tour guidato')}</b>{' '}
        <span className="muted">{tf('tour.step', 'passo {n}/{tot}', { n: step + 1, tot: pages.length })}</span>
      </div>
      <div style={{ fontSize: 13, marginBottom: 10 }}>{t(`tour.${page}`, page)}</div>
      <div className="row" style={{ justifyContent: 'flex-end' }}>
        <button onClick={onSkip}>{t('tour.skip', 'Salta il tour')}</button>
        <button className="primary" onClick={onNext}>{step + 1 >= pages.length ? t('tour.done', 'Fatto!') : t('tour.next', 'Avanti →')}</button>
      </div>
    </div>
  );
}
