/**
 * 171: punteggio fuzzy per la command palette: match di sottostringenza con bonus
 * per inizio parola e match consecutivi. 0 = nessun match, più alto = più rilevante.
 */
export function fuzzyScore(query: string, text: string): number {
  const q = query.trim().toLowerCase();
  const t = text.toLowerCase();
  if (!q) return 1;
  if (t.includes(q)) return 100 - t.indexOf(q); // sottostringa: bonus se all'inizio
  let score = 0;
  let qi = 0;
  let streak = 0;
  for (let ti = 0; ti < t.length && qi < q.length; ti++) {
    if (t[ti] === q[qi]) {
      streak++;
      score += 5 + streak * 2;
      if (ti === 0 || t[ti - 1] === ' ' || t[ti - 1] === '-' || t[ti - 1] === '/') score += 8; // inizio parola
      qi++;
    } else {
      streak = 0;
    }
  }
  return qi === q.length ? score : 0;
}

/** filtra e ordina per rilevanza fuzzy */
export function fuzzyFilter<T>(items: T[], query: string, label: (item: T) => string): T[] {
  return items
    .map((item) => ({ item, s: fuzzyScore(query, label(item)) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s)
    .map((x) => x.item);
}
