/**
 * Einfaches Textformat der Trainingspläne (wie im Generator):
 *   **fett**, Listen mit "- ", Unterpunkte mit "  - " (mind. zwei Leerzeichen), Leerzeile = neuer Absatz.
 * Ergebnis ist ein Strukturbaum, der per Template dargestellt wird – kein innerHTML, keine falsch verschachtelten Listen.
 */

export interface RichInline {
  text: string;
  bold: boolean;
}

export interface RichItem {
  inlines: RichInline[];
  children: RichItem[];
}

export type RichBlock = { kind: 'p'; inlines: RichInline[] } | { kind: 'ul'; items: RichItem[] };

const ITEM_RE = /^(\s*)[-•*]\s+(.*)$/;

export function parseInline(text: string): RichInline[] {
  const out: RichInline[] = [];
  const re = /\*\*(.+?)\*\*/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push({ text: text.slice(last, m.index), bold: false });
    out.push({ text: m[1], bold: true });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last), bold: false });
  return out.length ? out : [{ text: '', bold: false }];
}

export function parseRichText(src: string | undefined | null): RichBlock[] {
  const blocks: RichBlock[] = [];
  const lines = String(src ?? '').replace(/\r\n?/g, '\n').split('\n');
  let para: string[] = [];
  let list: { kind: 'ul'; items: RichItem[] } | null = null;

  const flushPara = () => {
    if (para.length) blocks.push({ kind: 'p', inlines: parseInline(para.join(' ')) });
    para = [];
  };
  const flushList = () => {
    if (list) blocks.push(list);
    list = null;
  };

  for (const raw of lines) {
    const line = raw.replace(/\t/g, '  ');
    if (!line.trim()) {
      flushPara();
      flushList();
      continue;
    }
    const m = ITEM_RE.exec(line);
    if (m) {
      flushPara();
      if (!list) list = { kind: 'ul', items: [] };
      const item: RichItem = { inlines: parseInline(m[2].trim()), children: [] };
      const sub = m[1].length >= 2;
      const parent = list.items[list.items.length - 1];
      // Unterpunkt ohne übergeordneten Punkt wird zum normalen Punkt (statt kaputtem HTML wie im Generator)
      if (sub && parent) parent.children.push(item);
      else list.items.push(item);
      continue;
    }
    // Fortsetzungszeile eines Listenpunkts (eingerückt, ohne Strich)
    if (list && /^\s{2,}\S/.test(line)) {
      const lastItem = list.items[list.items.length - 1];
      const target = lastItem.children.length ? lastItem.children[lastItem.children.length - 1] : lastItem;
      target.inlines.push({ text: ' ', bold: false }, ...parseInline(line.trim()));
      continue;
    }
    flushList();
    para.push(line.trim());
  }
  flushPara();
  flushList();
  return blocks;
}

/** Klartext (für Suche und Vorschauzeilen) */
export function richToPlain(src: string | undefined | null): string {
  return String(src ?? '')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/^\s*[-•*]\s+/gm, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Zeilenanfang der Cursor-Zeile mit einem Präfix versehen (Knöpfe „• Liste“ und „↳ Unterpunkt“).
 * Gibt neuen Text und neue Cursorposition zurück. Ersetzt einen vorhandenen Listen-Präfix statt ihn zu doppeln.
 */
export function prefixLine(text: string, cursor: number, prefix: '- ' | '  - '): { text: string; cursor: number } {
  const start = text.lastIndexOf('\n', Math.max(0, cursor - 1)) + 1;
  const endIdx = text.indexOf('\n', start);
  const end = endIdx < 0 ? text.length : endIdx;
  const line = text.slice(start, end);
  const body = line.replace(/^\s*[-•*]\s+/, '');
  const removed = line.length - body.length;
  const next = text.slice(0, start) + prefix + body + text.slice(end);
  return { text: next, cursor: Math.max(start + prefix.length, cursor - removed + prefix.length) };
}

/** Markierten Text (oder Platzhalter) in **…** einschließen */
export function wrapBold(text: string, from: number, to: number): { text: string; from: number; to: number } {
  const sel = text.slice(from, to) || 'fett';
  const next = text.slice(0, from) + `**${sel}**` + text.slice(to);
  return { text: next, from: from + 2, to: from + 2 + sel.length };
}
