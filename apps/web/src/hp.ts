/** rapporto PF attuali/massimi (0..1, clampato) */
export function hpRatio(current: number, max: number): number {
  if (max <= 0) return 1;
  return Math.max(0, Math.min(1, current / max));
}

/** colore barra PF: verde (pieni) -> giallo -> rosso (quasi a 0) */
export function hpColor(ratio: number): string {
  const r = Math.max(0, Math.min(1, ratio));
  return `hsl(${Math.round(r * 120)}, 65%, 45%)`;
}
