import {
  DojoBlock,
  DojoBlockType,
  DojoItem,
  DojoItemKind,
  DojoLink,
  DojoPlan,
  DojoSection,
  TABLE_COLS,
} from '../models/dojo-plan.model';
import { slugify } from './kata.utils';

export interface DojoParseResult {
  plan: DojoPlan | null;
  errors: string[];
  warnings: string[];
  /** true, wenn eine Datei des alten SuperGenerator.html umgewandelt wurde */
  legacy: boolean;
}

const TYPES: readonly DojoBlockType[] = ['section', 'infobox', 'highlight', 'note'];
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const str = (v: unknown): string => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '');
const opt = (v: unknown): string | undefined => {
  const s = str(v).trim();
  return s ? s : undefined;
};

/** Zufällige, kurze ID für neue Blöcke */
export function newBlockId(prefix = 'b'): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 8)}`;
}

export function emptyDojoPlan(): DojoPlan {
  return { schemaVersion: 2, planId: '', title: '', showTotal: true, numbering: true, blocks: [] };
}

export function newItem(kind: DojoItemKind): DojoItem {
  const id = newBlockId('i');
  switch (kind) {
    case 'text':
      return { id, kind, text: '' };
    case 'level':
      return { id, kind, title: '', tag: '', text: '' };
    case 'instruction':
      return { id, kind, title: '', icon: '', text: '' };
    case 'table':
      return { id, kind, head: ['', '', ''], rows: [['', '', ''], ['', '', '']] };
    case 'links':
      return { id, kind, links: [{ kind: 'fibel', ref: '' }] };
  }
}

export function newBlock(type: DojoBlockType): DojoBlock {
  const id = newBlockId(type.slice(0, 3));
  const items = [newItem('text')];
  return type === 'section' ? { id, type, title: '', minutes: 10, tags: [], items } : { id, type, title: '', tags: [], items };
}

/** Kopie eines Elements mit neuer Kennung */
export function copyItem(it: DojoItem): DojoItem {
  return { ...(JSON.parse(JSON.stringify(it)) as DojoItem), id: newBlockId('i') };
}

/**
 * Minuten aus einem Dauer-Text lesen (für alte Generator-Dateien).
 * „15 Min.“ → 15 · „3x3 Min.“ / „3 × 3 Min“ → 9 · „1 Std.“ / „1,5 h“ → 60 / 90 · „90 Sek.“ → 1,5 · „10–15 Min.“ → 15.
 * Ohne Einheit gilt die Zahl als Minuten. Nicht lesbar → undefined.
 */
export function minutesFromText(text: string | undefined): number | undefined {
  const t = String(text ?? '').toLowerCase().replace(',', '.');
  if (!t.trim()) return undefined;
  const num = '(\\d+(?:\\.\\d+)?)';
  const unit = '(std|stunde|stunden|h|min|minute|minuten|m|sek|sekunde|sekunden|s)?\\b\\.?';
  const factor = (u: string | undefined) => (!u || u.startsWith('m') ? 1 : u.startsWith('s') && u !== 'std' && !u.startsWith('stu') ? 1 / 60 : 60);
  let m = new RegExp(`${num}\\s*[x×*]\\s*${num}\\s*${unit}`).exec(t);
  if (m) return round(Number(m[1]) * Number(m[2]) * factor(m[3]));
  m = new RegExp(`${num}\\s*(?:-|–|bis)\\s*${num}\\s*${unit}`).exec(t);
  if (m) return round(Number(m[2]) * factor(m[3]));
  m = new RegExp(`${num}\\s*${unit}`).exec(t);
  if (m) return round(Number(m[1]) * factor(m[2]));
  return undefined;
}

const round = (n: number) => Math.round(n * 10) / 10;

/** Summe der Abschnitts-Minuten */
export function totalMinutes(plan: Pick<DojoPlan, 'blocks'>): number {
  return round(plan.blocks.reduce((s, b) => s + (b.type === 'section' && b.minutes ? b.minutes : 0), 0));
}

/** „95 Min.“ bzw. „1 Std. 35 Min.“ */
export function formatMinutes(min: number): string {
  if (!min) return '0 Min.';
  const h = Math.floor(min / 60);
  const m = round(min - h * 60);
  const mm = String(m).replace('.', ',');
  return h ? `${h} Std.${m ? ` ${mm} Min.` : ''}` : `${mm} Min.`;
}

/** Anzeige der Dauer eines Abschnitts */
export function sectionDuration(b: DojoSection): string {
  return b.durationText?.trim() || (b.minutes ? formatMinutes(b.minutes) : '');
}

/** Nummern der Abschnitte (Block-ID → 1, 2, …), wenn die Nummerierung an ist */
export function sectionNumbers(plan: Pick<DojoPlan, 'blocks' | 'numbering'>): Record<string, number> {
  const out: Record<string, number> = {};
  if (!plan.numbering) return out;
  let n = 0;
  for (const b of plan.blocks) if (b.type === 'section') out[b.id] = ++n;
  return out;
}

export function planKeyOfDojo(plan: Pick<DojoPlan, 'planId' | 'title'>): string {
  return slugify(plan.planId || plan.title) || 'trainingsplan';
}

/** „18.12.2026“ */
export function formatDate(iso: string | undefined): string {
  if (!iso || !DATE_RE.test(iso)) return '';
  const [y, m, d] = iso.split('-');
  return `${d}.${m}.${y}`;
}

/**
 * Plan-Datei prüfen und normalisieren. Akzeptiert Version 2 (Elemente), Version 1 (content/levels/…)
 * und Dateien des alten Generators (Minuten aus dem Dauer-Text, theme/collapsed werden verworfen).
 */
export function parseDojoPlan(text: string): DojoParseResult {
  let raw: unknown;
  try {
    raw = JSON.parse(String(text).replace(/^﻿/, ''));
  } catch (e) {
    return { plan: null, errors: [`Kein gültiges JSON (${(e as Error).message}).`], warnings: [], legacy: false };
  }
  return normalizeDojoPlan(raw);
}

export function normalizeDojoPlan(raw: unknown): DojoParseResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  if (!isObj(raw)) return { plan: null, errors: ['Die Datei enthält keinen Trainingsplan (Objekt erwartet).'], warnings, legacy: false };

  // Alte Generator-Dateien: Kopf ggf. in "header"/"meta", kein schemaVersion
  const head = isObj(raw['header']) ? raw['header'] : isObj(raw['meta']) ? raw['meta'] : raw;
  const legacy = raw['schemaVersion'] === undefined;
  if (!legacy && raw['schemaVersion'] !== 1 && raw['schemaVersion'] !== 2)
    errors.push(`schemaVersion ${str(raw['schemaVersion'])} wird nicht unterstützt (erwartet: 1 oder 2).`);
  if (!Array.isArray(raw['blocks'])) {
    errors.push('„blocks“ fehlt oder ist keine Liste.');
    return { plan: null, errors, warnings, legacy };
  }

  const title = str(head['title'] ?? raw['title']).trim();
  if (!title) errors.push('Titel fehlt („title“).');
  const date = opt(head['date'] ?? raw['date']);
  if (date && !DATE_RE.test(date)) warnings.push(`Datum „${date}“ ist nicht im Format JJJJ-MM-TT und wurde entfernt.`);

  const showTotalRaw = head['showTotal'] ?? head['showTotalDuration'] ?? raw['showTotal'] ?? raw['showTotalDuration'];
  const plan: DojoPlan = {
    schemaVersion: 2,
    planId: opt(raw['planId']) ?? opt(head['planId']) ?? '',
    title,
    subtitle: opt(head['subtitle'] ?? raw['subtitle']),
    date: date && DATE_RE.test(date) ? date : undefined,
    showTotal: showTotalRaw === undefined ? true : !!showTotalRaw,
    numbering: raw['numbering'] === undefined ? !legacy : !!raw['numbering'],
    blocks: [],
  };
  if (!plan.planId) plan.planId = slugify(title) || 'trainingsplan';

  const ids = new Set<string>();
  const itemIds = new Set<string>();
  (raw['blocks'] as unknown[]).forEach((b, i) => {
    const where = `Block ${i + 1}`;
    if (!isObj(b)) {
      errors.push(`${where}: kein Objekt.`);
      return;
    }
    const type = str(b['type']) as DojoBlockType;
    if (!TYPES.includes(type)) {
      errors.push(`${where}: unbekannter Typ „${str(b['type']) || '(fehlt)'}“ – erlaubt: ${TYPES.join(', ')}.`);
      return;
    }
    let id = opt(b['id']) ?? newBlockId(type.slice(0, 3));
    if (ids.has(id)) {
      const old = id;
      id = `${id}-${ids.size + 1}`;
      warnings.push(`${where}: doppelte ID „${old}“ → „${id}“.`);
    }
    ids.add(id);
    const tags = parseTags(b['tags'] ?? b['tag']);
    const base = { id, title: str(b['title'] ?? b['heading']).trim(), tags, items: parseItems(b, where, warnings, itemIds) };
    if (type === 'section') {
      const durText = opt(b['durationText'] ?? b['duration']);
      let minutes = typeof b['minutes'] === 'number' && b['minutes'] >= 0 ? b['minutes'] : undefined;
      if (minutes === undefined && durText) minutes = minutesFromText(durText);
      if (b['minutes'] !== undefined && typeof b['minutes'] !== 'number') warnings.push(`${where}: „minutes“ ist keine Zahl.`);
      const section: DojoSection = { ...base, type, minutes };
      // Anzeigetext nur behalten, wenn er mehr sagt als „15 Min.“
      if (durText && !/^\d+(?:[.,]\d+)?\s*(min\.?|minuten)?$/i.test(durText)) section.durationText = durText;
      plan.blocks.push(section);
    } else {
      plan.blocks.push({ ...base, type });
    }
  });

  // Alte Dateien mit festen Nummern im Titel („3. Hauptteil“): Nummern entfernen, App nummeriert selbst
  const sections = plan.blocks.filter((b) => b.type === 'section');
  if (legacy && sections.length && sections.every((b) => /^\d+\.\s+/.test(b.title))) {
    sections.forEach((b) => (b.title = b.title.replace(/^\d+\.\s+/, '')));
    plan.numbering = true;
  }

  if (legacy && !errors.length) warnings.push('Datei des alten Generators umgewandelt: Minuten aus dem Dauer-Text gelesen, Farbschema und Auf-/Zuklapp-Zustand verworfen.');
  return { plan: errors.length ? null : plan, errors, warnings, legacy };
}

function parseTags(raw: unknown): string[] {
  const list = Array.isArray(raw) ? raw : typeof raw === 'string' ? [raw] : [];
  const out: string[] = [];
  for (const t of list) {
    const v = str(t).trim();
    if (v && !out.includes(v)) out.push(v);
  }
  return out;
}

/**
 * Elemente eines Bausteins. Version 2: Liste „items“.
 * Version 1 / alter Generator: content → Text, levels (kumite, levelBlocks) → Level-Blöcke,
 * instructions → Anweisungen, links → Verweise – in dieser Reihenfolge.
 */
function parseItems(b: Record<string, unknown>, where: string, warnings: string[], ids: Set<string>): DojoItem[] {
  const id = (v: unknown) => {
    let x = opt(v) ?? newBlockId('i');
    while (ids.has(x)) x = newBlockId('i');
    ids.add(x);
    return x;
  };
  const out: DojoItem[] = [];

  if (b['items'] !== undefined) {
    if (!Array.isArray(b['items'])) {
      warnings.push(`${where}: „items“ ist keine Liste und wurde ignoriert.`);
      return out;
    }
    (b['items'] as unknown[]).forEach((x, k) => {
      if (!isObj(x)) return;
      const kind = str(x['kind']);
      switch (kind) {
        case 'text':
          out.push({ id: id(x['id']), kind, text: str(x['text']) });
          break;
        case 'level':
          out.push({ id: id(x['id']), kind, title: str(x['title']).trim(), tag: opt(x['tag']), text: str(x['text'] ?? x['description']) });
          break;
        case 'instruction':
          out.push({ id: id(x['id']), kind, title: opt(x['title']), icon: opt(x['icon']), text: str(x['text'] ?? x['content']) });
          break;
        case 'table': {
          const row = (r: unknown) => Array.from({ length: TABLE_COLS }, (_, c) => (Array.isArray(r) ? str(r[c]) : ''));
          const head = Array.isArray(x['head']) ? row(x['head']) : undefined;
          const rows = Array.isArray(x['rows']) ? (x['rows'] as unknown[]).map(row) : [];
          if (Array.isArray(x['rows']) && (x['rows'] as unknown[]).some((r) => Array.isArray(r) && r.length > TABLE_COLS))
            warnings.push(`${where}, Element ${k + 1}: Tabelle hat mehr als ${TABLE_COLS} Spalten – überzählige wurden entfernt.`);
          out.push({ id: id(x['id']), kind, head, rows });
          break;
        }
        case 'links': {
          const links = parseLinks(x['links'], where, warnings) ?? [];
          out.push({ id: id(x['id']), kind, links });
          break;
        }
        default:
          warnings.push(`${where}, Element ${k + 1}: unbekannte Art „${kind || '(fehlt)'}“ wurde ignoriert.`);
      }
    });
    return out;
  }

  // Version 1 und alter Generator
  const content = str(b['content'] ?? b['text']);
  if (content.trim()) out.push({ id: id(undefined), kind: 'text', text: content });
  const levels = b['levels'] ?? b['kumite'] ?? b['levelBlocks'];
  if (levels !== undefined && !Array.isArray(levels)) warnings.push(`${where}: Level-Blöcke sind keine Liste und wurden ignoriert.`);
  if (Array.isArray(levels))
    for (const l of levels.filter(isObj)) {
      const title = str(l['title']).trim();
      const text = str(l['description'] ?? l['desc'] ?? l['text']);
      if (title || text) out.push({ id: id(undefined), kind: 'level', title, tag: opt(l['tag']), text });
    }
  if (Array.isArray(b['instructions']))
    for (const x of (b['instructions'] as unknown[]).filter(isObj)) {
      const text = str(x['content'] ?? x['text']);
      if (opt(x['title']) || text.trim()) out.push({ id: id(undefined), kind: 'instruction', title: opt(x['title']), text });
    }
  const links = parseLinks(b['links'], where, warnings);
  if (links?.length) out.push({ id: id(undefined), kind: 'links', links });
  return out;
}

function parseLinks(raw: unknown, where: string, warnings: string[]): DojoLink[] | undefined {
  if (raw === undefined) return undefined;
  if (!Array.isArray(raw)) {
    warnings.push(`${where}: „links“ ist keine Liste und wurde ignoriert.`);
    return undefined;
  }
  const out = raw
    .filter(isObj)
    .filter((l) => (l['kind'] === 'fibel' || l['kind'] === 'kata' || l['kind'] === 'formen') && typeof l['ref'] === 'string' && l['ref'])
    .map((l) => ({ kind: l['kind'] as DojoLink['kind'], ref: l['ref'] as string, label: opt(l['label']) }));
  return out.length ? out : undefined;
}

/** Element für Speichern/Export bereinigen; leere Elemente → null */
function cleanItem(it: DojoItem): Record<string, unknown> | null {
  const trimEnd = (t: string) => t.replace(/\s+$/, '');
  switch (it.kind) {
    case 'text':
      return it.text.trim() ? { id: it.id, kind: it.kind, text: trimEnd(it.text) } : null;
    case 'level': {
      if (!it.title.trim() && !it.text.trim()) return null;
      return { id: it.id, kind: it.kind, title: it.title.trim(), ...(it.tag?.trim() ? { tag: it.tag.trim() } : {}), text: trimEnd(it.text) };
    }
    case 'instruction': {
      if (!it.title?.trim() && !it.text.trim()) return null;
      return {
        id: it.id,
        kind: it.kind,
        ...(it.title?.trim() ? { title: it.title.trim() } : {}),
        ...(it.icon?.trim() ? { icon: it.icon.trim() } : {}),
        text: trimEnd(it.text),
      };
    }
    case 'table': {
      const norm = (r: string[]) => Array.from({ length: TABLE_COLS }, (_, c) => (r[c] ?? '').trim());
      const rows = it.rows.map(norm).filter((r) => r.some(Boolean));
      const head = it.head ? norm(it.head) : undefined;
      const hasHead = !!head?.some(Boolean);
      if (!rows.length && !hasHead) return null;
      return { id: it.id, kind: it.kind, ...(hasHead ? { head } : {}), rows };
    }
    case 'links': {
      const links = it.links.filter((l) => l.ref).map((l) => ({ kind: l.kind, ref: l.ref, ...(l.label?.trim() ? { label: l.label.trim() } : {}) }));
      return links.length ? { id: it.id, kind: it.kind, links } : null;
    }
  }
}

/** Für Speichern und Export: leere Felder entfernen, Reihenfolge der Schlüssel festlegen */
export function cleanDojoPlan(p: DojoPlan): DojoPlan {
  const out: DojoPlan = {
    schemaVersion: 2,
    planId: p.planId.trim() || planKeyOfDojo(p),
    title: p.title.trim(),
    showTotal: p.showTotal,
    numbering: p.numbering,
    blocks: [],
  };
  if (p.subtitle?.trim()) out.subtitle = p.subtitle.trim();
  if (p.date && DATE_RE.test(p.date)) out.date = p.date;
  for (const b of p.blocks) {
    const base: Record<string, unknown> = { id: b.id, type: b.type, title: b.title.trim() };
    if (b.type === 'section') {
      if (typeof b.minutes === 'number' && b.minutes >= 0) base['minutes'] = b.minutes;
      if (b.durationText?.trim()) base['durationText'] = b.durationText.trim();
    }
    const tags = parseTags(b.tags ?? []);
    if (tags.length) base['tags'] = tags;
    base['items'] = (b.items ?? []).map(cleanItem).filter((x) => !!x);
    out.blocks.push(base as unknown as DojoBlock);
  }
  return out;
}

/** Datei-Inhalt für den Export (ohne App-Zustand wie Ordner oder Auf-/Zuklappen) */
export function exportDojoPlan(p: DojoPlan): DojoPlan {
  return cleanDojoPlan(p);
}

/** Prüfung vor dem Speichern im Editor (Fundstellen wie beim Import) */
export function validateDojoPlan(p: DojoPlan): string[] {
  const errors: string[] = [];
  if (!p.title.trim()) errors.push('Bitte einen Titel eingeben.');
  if (p.date && !DATE_RE.test(p.date)) errors.push('Datum bitte im Format JJJJ-MM-TT.');
  p.blocks.forEach((b, i) => {
    if (b.type !== 'note' && !b.title.trim()) errors.push(`Block ${i + 1} (${b.type === 'section' ? 'Abschnitt' : b.type === 'infobox' ? 'Infobox' : 'Fokus-Block'}): Titel fehlt.`);
    if (b.type === 'section' && b.minutes !== undefined && (!Number.isFinite(b.minutes) || b.minutes < 0)) errors.push(`Block ${i + 1}: Minuten müssen eine Zahl ≥ 0 sein.`);
  });
  return errors;
}

/**
 * Element verschieben – innerhalb eines Bausteins oder in einen anderen.
 * `toIndex` ist die Einfügestelle in der Ziel-Liste, wie sie VOR dem Herausnehmen aussieht (0 … Länge).
 */
export function transferItem(blocks: readonly DojoBlock[], fromBlock: string, fromIndex: number, toBlock: string, toIndex: number): DojoBlock[] {
  const src = blocks.find((b) => b.id === fromBlock);
  const dst = blocks.find((b) => b.id === toBlock);
  const item = src?.items[fromIndex];
  if (!src || !dst || !item) return [...blocks];
  let at = Math.max(0, Math.min(toIndex, dst.items.length));
  if (src === dst) {
    if (at > fromIndex) at--;
    if (at === fromIndex) return [...blocks];
  }
  return blocks.map((b) => {
    let items = b.items;
    if (b.id === fromBlock) items = items.filter((_, k) => k !== fromIndex);
    if (b.id === toBlock) items = [...items.slice(0, at), item, ...items.slice(at)];
    return items === b.items ? b : { ...b, items };
  });
}
