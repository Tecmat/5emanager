/**
 * Diff strutturale fra due oggetti JSON (usato per confrontare le versioni di una scheda).
 * Ritorna la lista dei campi cambiati: { path, from, to } con from/to in formato leggibile
 * ('—' se assente). Confronto ricorsivo su oggetti e array (per indice).
 */
export interface JsonDiff {
  path: string;
  from: string;
  to: string;
}

const fmt = (v: unknown): string => {
  if (v === undefined) return '—';
  if (typeof v === 'string') return v.length > 60 ? v.slice(0, 57) + '…' : v;
  if (typeof v === 'object' && v !== null) {
    const s = JSON.stringify(v);
    return s.length > 60 ? s.slice(0, 57) + '…' : s;
  }
  return String(v);
};

export function diffJson(a: unknown, b: unknown, basePath = ''): JsonDiff[] {
  const out: JsonDiff[] = [];
  if (a === b) return out;
  const aObj = typeof a === 'object' && a !== null;
  const bObj = typeof b === 'object' && b !== null;
  if (!aObj || !bObj || Array.isArray(a) !== Array.isArray(b)) {
    out.push({ path: basePath || '(radice)', from: fmt(a), to: fmt(b) });
    return out;
  }
  const keys = new Set([...Object.keys(a as object), ...Object.keys(b as object)]);
  for (const k of keys) {
    const path = basePath ? `${basePath}.${k}` : k;
    const av = (a as Record<string, unknown>)[k];
    const bv = (b as Record<string, unknown>)[k];
    if (av === bv) continue;
    if (typeof av === 'object' && av !== null && typeof bv === 'object' && bv !== null && Array.isArray(av) === Array.isArray(bv)) {
      out.push(...diffJson(av, bv, path));
    } else {
      out.push({ path, from: fmt(av), to: fmt(bv) });
    }
  }
  return out;
}
