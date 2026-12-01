/** Calcolo del contrasto WCAG 2.x fra due colori hex: luminanza relativa e rapporto. */

function srgbToLin(c: number): number {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

export function relLuminance(hex: string): number {
  let h = hex.trim().replace(/^#/, '');
  if (/^[0-9a-f]{3}$/i.test(h)) h = h.split('').map((c) => c + c).join('');
  const m = /^([0-9a-f]{6})$/i.exec(h);
  if (!m) return 0;
  const n = parseInt(m[1], 16);
  const r = srgbToLin((n >> 16) & 255);
  const g = srgbToLin((n >> 8) & 255);
  const b = srgbToLin(n & 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** rapporto di contrasto WCAG (1..21) fra foreground e background */
export function contrastRatio(fg: string, bg: string): number {
  const l1 = relLuminance(fg);
  const l2 = relLuminance(bg);
  const hi = Math.max(l1, l2);
  const lo = Math.min(l1, l2);
  return (hi + 0.05) / (lo + 0.05);
}

/** livello WCAG del rapporto: AAA (>=7), AA (>=4.5), AA large (>=3), oppure fail */
export function wcagLevel(ratio: number): 'AAA' | 'AA' | 'AA large' | 'fail' {
  if (ratio >= 7) return 'AAA';
  if (ratio >= 4.5) return 'AA';
  if (ratio >= 3) return 'AA large';
  return 'fail';
}
