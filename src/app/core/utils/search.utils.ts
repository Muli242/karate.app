/** Für die Suche vereinheitlichen: Kleinschreibung, ohne Akzente/Makrons (Ōyō → oyo), ß → ss, Bindestriche → Leerzeichen */
export function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ß/g, 'ss')
    .replace(/[-–_/]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function tokenize(query: string): string[] {
  return normalize(query).split(' ').filter(Boolean);
}

/** Alle Suchbegriffe müssen vorkommen (UND-Verknüpfung). Kanji werden direkt verglichen. */
export function matchesAll(haystack: string, tokens: readonly string[]): boolean {
  return tokens.every((t) => haystack.includes(t));
}

/** Textausschnitt rund um den ersten Treffer */
export function snippet(text: string, tokens: readonly string[], radius = 60): string {
  const norm = normalize(text);
  const plain = text.replace(/\s+/g, ' ').trim();
  // Positionen in normalisiertem und Originaltext sind nicht identisch – Annäherung über das Verhältnis
  const hit = tokens.map((t) => norm.indexOf(t)).filter((i) => i >= 0).sort((a, b) => a - b)[0] ?? 0;
  const pos = Math.round((hit / Math.max(norm.length, 1)) * plain.length);
  const start = Math.max(0, pos - radius);
  const end = Math.min(plain.length, pos + radius * 2);
  return `${start > 0 ? '… ' : ''}${plain.slice(start, end).trim()}${end < plain.length ? ' …' : ''}`;
}
