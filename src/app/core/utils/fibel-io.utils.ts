import {
  FibelChapter,
  FibelData,
  FibelEntry,
  FibelExportFile,
  FibelKataText,
  StoredFibelChapter,
} from '../models/fibel.model';
import { slugify } from './kata.utils';

/*
 * Import und Export einzelner Fibel-Kapitel.
 * Reine Funktionen (ohne Angular) – damit testbar und in Service und Oberfläche gleich verwendet.
 */

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => v !== null && typeof v === 'object' && !Array.isArray(v);
const str = (v: unknown): string => (typeof v === 'string' ? v : v == null ? '' : String(v));

const ENTRY_FIELDS = ['id', 'kind', 'variant', 'icon', 'title', 'subtitle', 'kanji', 'html', 'text', 'image'];
const CHAPTER_FIELDS = ['id', 'number', 'title', 'kanji', 'entries', 'kata', 'custom'];

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

/** Reiner Text aus einfachem HTML – für die Suche (Tags entfernen, Entities auflösen) */
export function htmlToText(html: string): string {
  return html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&(#\d+|#x[\da-f]+|\w+);/gi, (m, e: string) => {
      if (e[0] === '#') {
        const code = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
        return Number.isFinite(code) ? String.fromCodePoint(code) : m;
      }
      return ENTITIES[e.toLowerCase()] ?? m;
    })
    .replace(/\s+/g, ' ')
    .trim();
}

/** Eintrag vervollständigen: fehlender Suchtext wird aus dem HTML erzeugt */
export function withSearchText(e: FibelEntry): FibelEntry {
  return e.text ? e : { ...e, text: htmlToText(e.html) };
}

/**
 * Mitgelieferte fibel.json vervollständigen – damit von Hand eingefügte Kapitel genauso funktionieren wie importierte:
 * fehlende Kapitel-ID/-Nummer, fehlende oder doppelte Eintrags-IDs (Sprungmarken!), fehlende Standardfelder und Suchtext.
 * Vorhandene, eindeutige IDs bleiben unverändert.
 * @param reservedEntryIds IDs, die schon anderweitig belegt sind (z. B. Kata-Sprungziele)
 */
export function normalizeFibelData(data: FibelData, reservedEntryIds: Iterable<string> = []): FibelData {
  const chapterIds = new Set<string>();
  const entryIds = new Set<string>(reservedEntryIds);
  let lastNumber = 0;
  const chapters = data.chapters.map((raw): FibelChapter => {
    const c = (raw ?? {}) as Partial<FibelChapter>;
    const number = typeof c.number === 'number' && c.number > 0 ? c.number : lastNumber + 1;
    lastNumber = number;
    const title = str(c.title).trim() || `Kapitel ${number}`;
    const id = uniqueId(str(c.id).trim() || `kapitel-${number}`, chapterIds);
    chapterIds.add(id);
    const entries = (Array.isArray(c.entries) ? c.entries : []).map((rawE, j): FibelEntry => {
      const e = (rawE ?? {}) as Partial<FibelEntry>;
      const eTitle = str(e.title).trim() || `Eintrag ${j + 1}`;
      let eid = str(e.id).trim() || slugify(eTitle) || `eintrag-${j + 1}`;
      if (entryIds.has(eid)) eid = uniqueId(`${id}-${eid}`, entryIds);
      entryIds.add(eid);
      const entry: FibelEntry = {
        id: eid,
        kind: e.kind === 'box' ? 'box' : 'entry',
        variant: str(e.variant),
        title: eTitle,
        subtitle: str(e.subtitle),
        kanji: str(e.kanji),
        html: str(e.html),
        text: str(e.text),
      };
      if (e.icon) entry.icon = str(e.icon);
      if (e.image) entry.image = str(e.image);
      return withSearchText(entry);
    });
    const chapter: FibelChapter = { id, number, title, kanji: str(c.kanji), entries };
    if (c.kata) chapter.kata = true;
    return chapter;
  });
  return { ...data, chapters };
}
export interface ImportContext {
  /** Bereits vergebene Kapitel-IDs (Grundbestand + eigene) */
  chapterIds: ReadonlySet<string>;
  /** Bereits vergebene Eintrags-IDs (inkl. Kata-Sprungziele) */
  entryIds: ReadonlySet<string>;
  now?: Date;
}

export interface ImportResult {
  chapters: StoredFibelChapter[];
  errors: string[];
  warnings: string[];
}

/**
 * Datei-Inhalt auswerten. Akzeptiert:
 * - Exportdatei der App ({ format, chapters: [...] })
 * - komplette fibel.json ({ chapters: [...] })
 * - Liste von Kapiteln ([...])
 * - einzelnes Kapitel ({ title, entries })
 */
export function parseFibelImport(text: string, ctx: ImportContext, source = 'Datei'): ImportResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  let data: unknown;
  try {
    data = JSON.parse(String(text).replace(/^﻿/, ''));
  } catch (e) {
    return { chapters: [], errors: [`${source}: Kein gültiges JSON (${(e as Error).message}).`], warnings };
  }

  let rawChapters: unknown[];
  if (Array.isArray(data)) rawChapters = data;
  else if (isObj(data) && Array.isArray(data['chapters'])) rawChapters = data['chapters'];
  else if (isObj(data) && ('entries' in data || 'title' in data)) rawChapters = [data];
  else {
    return {
      chapters: [],
      errors: [`${source}: Keine Kapitel gefunden. Erwartet wird ein Kapitel, eine Liste von Kapiteln oder eine Export-Datei der Fibel.`],
      warnings,
    };
  }
  if (!rawChapters.length) {
    return { chapters: [], errors: [`${source}: Die Datei enthält keine Kapitel.`], warnings };
  }

  const chapterIds = new Set(ctx.chapterIds);
  const entryIds = new Set(ctx.entryIds);
  const chapters: StoredFibelChapter[] = [];
  const importedAt = (ctx.now ?? new Date()).toISOString();

  rawChapters.forEach((raw, i) => {
    const label = `${source}, Kapitel ${i + 1}${isObj(raw) && raw['title'] ? ` („${str(raw['title'])}“)` : ''}`;
    if (!isObj(raw)) {
      errors.push(`${label}: Ungültiger Eintrag (kein Objekt).`);
      return;
    }
    if (raw['kata'] === true) {
      warnings.push(`${label}: Das Kata-Kapitel wird aus den Kata-Daten der App erzeugt und nicht importiert.`);
      return;
    }
    const title = str(raw['title']).trim();
    if (!title) {
      errors.push(`${label}: Der Kapiteltitel fehlt.`);
      return;
    }
    unknownFields(raw, CHAPTER_FIELDS, label, warnings);

    const rawEntries = raw['entries'];
    if (rawEntries !== undefined && !Array.isArray(rawEntries)) {
      errors.push(`${label}: 'entries' muss eine Liste sein.`);
      return;
    }
    if (!rawEntries?.length) warnings.push(`${label}: Das Kapitel enthält keine Einträge.`);

    // Kapitel-ID: lesbar aus dem Titel, eindeutig – Nummer und ID aus der Datei werden bewusst nicht übernommen
    const id = uniqueId(`kapitel-${slugify(title) || 'eigenes'}`, chapterIds);
    chapterIds.add(id);

    const entries: FibelEntry[] = [];
    const renamed: string[] = [];
    let entryErrors = false;
    (rawEntries ?? []).forEach((re: unknown, j) => {
      const eLabel = `${label} → Eintrag ${j + 1}${isObj(re) && re['title'] ? ` („${str(re['title'])}“)` : ''}`;
      if (!isObj(re)) {
        errors.push(`${eLabel}: Ungültiger Eintrag (kein Objekt).`);
        entryErrors = true;
        return;
      }
      const eTitle = str(re['title']).trim();
      if (!eTitle) {
        errors.push(`${eLabel}: Der Titel fehlt.`);
        entryErrors = true;
        return;
      }
      if (typeof re['html'] !== 'string') {
        errors.push(`${eLabel}: Der Inhalt ('html') fehlt oder ist kein Text.`);
        entryErrors = true;
        return;
      }
      unknownFields(re, ENTRY_FIELDS, eLabel, warnings);

      const wanted = str(re['id']).trim() || slugify(eTitle) || `eintrag-${j + 1}`;
      let eid = wanted;
      if (entryIds.has(eid)) {
        eid = uniqueId(`${id}-${wanted}`, entryIds);
        renamed.push(wanted);
      }
      entryIds.add(eid);

      const kind = re['kind'] === 'box' ? 'box' : 'entry';
      if (re['kind'] !== undefined && re['kind'] !== 'box' && re['kind'] !== 'entry') {
        warnings.push(`${eLabel}: Unbekannte Art „${str(re['kind'])}“ – wird als Begriffskarte angezeigt.`);
      }
      const entry: FibelEntry = {
        id: eid,
        kind,
        variant: str(re['variant']),
        title: eTitle,
        subtitle: str(re['subtitle']),
        kanji: str(re['kanji']),
        html: re['html'],
        text: str(re['text']),
      };
      if (re['icon']) entry.icon = str(re['icon']);
      if (re['image']) entry.image = str(re['image']).split('/').pop() ?? '';
      entries.push(withSearchText(entry));
    });

    // Fehlerhafte Kapitel werden nicht halb übernommen
    if (entryErrors) {
      chapterIds.delete(id);
      entries.forEach((e) => entryIds.delete(e.id));
      return;
    }
    if (renamed.length) {
      const list = renamed.slice(0, 3).map((r) => `„${r}“`).join(', ') + (renamed.length > 3 ? ' …' : '');
      warnings.push(
        `${label}: ${renamed.length} Eintrags-ID${renamed.length === 1 ? ' war' : 's waren'} schon vergeben und ` +
          `${renamed.length === 1 ? 'wurde' : 'wurden'} automatisch angepasst (${list}).`,
      );
    }
    chapters.push({ id, title, kanji: str(raw['kanji']), entries, importedAt });
  });

  return { chapters, errors, warnings };
}

/** Export-Datei erstellen – die Kapitel behalten ihre angezeigte Nummer */
export function buildFibelExport(
  chapters: readonly FibelChapter[],
  kataTexts?: Record<string, FibelKataText>,
  now = new Date(),
): FibelExportFile {
  const file: FibelExportFile = {
    format: 'karate-fibel-kapitel',
    version: 1,
    exportedAt: now.toISOString(),
    chapters: chapters.map((c) => {
      const out: FibelChapter = {
        id: c.id,
        number: c.number,
        title: c.title,
        kanji: c.kanji,
        entries: c.entries.map((e) => ({ ...e })),
      };
      if (c.kata) out.kata = true;
      return out;
    }),
  };
  if (kataTexts && chapters.some((c) => c.kata)) file.kata = { ...kataTexts };
  return file;
}

/** Dateiname für den Export, z. B. fibel-kapitel-11_kumite.json oder fibel-kapitel-3-4-11.json */
export function exportFileName(chapters: readonly FibelChapter[]): string {
  if (chapters.length === 1) {
    const c = chapters[0];
    return `fibel-kapitel-${c.number}_${slugify(c.title).slice(0, 40) || 'kapitel'}.json`;
  }
  const nums = chapters.map((c) => c.number);
  return nums.length <= 6 ? `fibel-kapitel-${nums.join('-')}.json` : `fibel-${nums.length}-kapitel.json`;
}

function uniqueId(base: string, used: ReadonlySet<string>): string {
  if (!used.has(base)) return base;
  let i = 2;
  while (used.has(`${base}-${i}`)) i++;
  return `${base}-${i}`;
}

function unknownFields(obj: Obj, allowed: readonly string[], label: string, warnings: string[]): void {
  const unknown = Object.keys(obj).filter((k) => !allowed.includes(k));
  if (unknown.length) warnings.push(`${label}: Unbekannte Felder werden ignoriert: ${unknown.join(', ')}.`);
}
