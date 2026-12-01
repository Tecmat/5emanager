import { useStore } from './store.js';

/**
 * Tooltip "?" sulle meccaniche: mostra la spiegazione al hover/focus (accessibile da tastiera).
 * Uso: <MechTip k="ca" /> — le spiegazioni sono le chiavi i18n mt.<k>.
 */
export default function MechTip({ k, text }: { k: string; text?: string }) {
  const { t } = useStore();
  const body = text ?? t(`mt.${k}`, '');
  if (!body) return null;
  return (
    <span className="mechtip">
      <button type="button" className="q" aria-label={t('mt.help', 'Spiegazione meccanica')}>?</button>
      <span className="tip" role="tooltip">{body}</span>
    </span>
  );
}
