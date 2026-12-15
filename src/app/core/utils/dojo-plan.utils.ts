import {
  DojoBlock,
  DojoBlockType,
  DojoInstruction,
  DojoLevel,
  DojoLink,
  DojoPlan,
  DojoSection,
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
  return { schemaVersion: 1, planId: '', title: '', showTotal: true, numbering: true, blocks: [] };
}

export function newBlock(type: DojoBlockType): DojoBlock {
  const id = newBlockId(type.slice(0, 3));
  switch (type) {
    case 'section':
      return { id, type, title: '', minutes: 10, content: '', levels: [] };
    case 'infobox':
      return { id, type, title: '', content: '' };
    case 'highlight':
      return { id, type, title: '', content: '', tag: '' };
    case 'note':
      return { id, type, title: '', content: '' };
  }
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
 * Plan-Datei prüfen und normalisieren. Akzeptiert das neue Format (schemaVersion 1)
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
  if (!legacy && raw['schemaVersion'] !== 1) errors.push(`schemaVersion ${str(raw['schemaVersion'])} wird nicht unterstützt (erwartet: 1).`);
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
    schemaVersion: 1,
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
    const base = {
      id,
      title: str(b['title'] ?? b['heading']).trim(),
      content: str(b['content'] ?? b['text']) || undefined,
      links: parseLinks(b['links'], where, warnings),
    };
    if (type === 'section') {
      const durText = opt(b['durationText'] ?? b['duration']);
      let minutes = typeof b['minutes'] === 'number' && b['minutes'] >= 0 ? b['minutes'] : undefined;
      if (minutes === undefined && durText) minutes = minutesFromText(durText);
      if (b['minutes'] !== undefined && typeof b['minutes'] !== 'number') warnings.push(`${where}: „minutes“ ist keine Zahl.`);
      const section: DojoSection = { ...base, type, minutes };
      // Anzeigetext nur behalten, wenn er mehr sagt als „15 Min.“
      if (durText && !/^\d+(?:[.,]\d+)?\s*(min\.?|minuten)?$/i.test(durText)) section.durationText = durText;
      const levels = parseLevels(b['levels'] ?? b['kumite'] ?? b['levelBlocks'], where, warnings);
      if (levels.length) section.levels = levels;
      const instructions = parseInstructions(b['instructions'], where, warnings);
      if (instructions.length) section.instructions = instructions;
      plan.blocks.push(section);
    } else if (type === 'highlight') {
      plan.blocks.push({ ...base, type, tag: opt(b['tag']) });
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

function parseLevels(raw: unknown, where: string, warnings: string[]): DojoLevel[] {
  if (raw === undefined) return [];
  if (!Array.isArray(raw)) {
    warnings.push(`${where}: Level-Blöcke sind keine Liste und wurden ignoriert.`);
    return [];
  }
  return raw
    .filter(isObj)
    .map((l) => ({ title: str(l['title']).trim(), description: str(l['description'] ?? l['desc'] ?? l['text']), tag: opt(l['tag']) }))
    .filter((l) => l.title || l.description);
}

function parseInstructions(raw: unknown, where: string, warnings: string[]): DojoInstruction[] {
  if (raw === undefined) return [];
  if (!Array.isArray(raw)) {
    warnings.push(`${where}: Anweisungsboxen sind keine Liste und wurden ignoriert.`);
    return [];
  }
  return raw
    .filter(isObj)
    .map((x) => ({ title: opt(x['title']), content: str(x['content'] ?? x['text']) }))
    .filter((x) => x.title || x.content.trim());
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

/** Für Speichern und Export: leere Felder entfernen, Reihenfolge der Schlüssel festlegen */
export function cleanDojoPlan(p: DojoPlan): DojoPlan {
  const out: DojoPlan = {
    schemaVersion: 1,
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
    if (b.content?.trim()) base['content'] = b.content.replace(/\s+$/, '');
    if (b.type === 'highlight' && b.tag?.trim()) base['tag'] = b.tag.trim();
    if (b.type === 'section') {
      const levels = (b.levels ?? [])
        .map((l) => ({ title: l.title.trim(), description: l.description.replace(/\s+$/, ''), ...(l.tag?.trim() ? { tag: l.tag.trim() } : {}) }))
        .filter((l) => l.title || l.description);
      if (levels.length) base['levels'] = levels;
      const instructions = (b.instructions ?? [])
        .map((x) => ({ ...(x.title?.trim() ? { title: x.title.trim() } : {}), content: x.content.replace(/\s+$/, '') }))
        .filter((x) => x.title || x.content);
      if (instructions.length) base['instructions'] = instructions;
    }
    if (b.links?.length) base['links'] = b.links.map((l) => ({ kind: l.kind, ref: l.ref, ...(l.label?.trim() ? { label: l.label.trim() } : {}) }));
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
