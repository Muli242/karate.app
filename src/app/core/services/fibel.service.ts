import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  FibelChapter,
  FibelData,
  FibelExportFile,
  FibelSearchHit,
  FIBEL_KATA_CHAPTER,
  KATA_OVERVIEW_ID,
  StoredFibelChapter,
  kataEntryId,
} from '../models/fibel.model';
import { downloadJson } from '../utils/file.utils';
import { buildFibelExport, exportFileName, normalizeFibelData, parseFibelImport, withSearchText } from '../utils/fibel-io.utils';
import { matchesAll, normalize, snippet, tokenize } from '../utils/search.utils';
import { KataDataService } from './kata-data.service';
import { StorageService } from './storage.service';

const KEY_CUSTOM = 'kdt.fibelChapters';

const isStoredList = (v: unknown): v is StoredFibelChapter[] =>
  Array.isArray(v) &&
  v.every((c) => !!c && typeof c === 'object' && typeof c.id === 'string' && typeof c.title === 'string' && Array.isArray(c.entries));

export interface FibelImportSummary {
  added: { id: string; number: number; title: string }[];
  errors: string[];
  warnings: string[];
}

interface IndexItem extends Omit<FibelSearchHit, 'snippet'> {
  haystack: string;
  text: string;
}

const isFibel = (v: unknown): v is FibelData =>
  !!v && typeof v === 'object' && Array.isArray((v as FibelData).chapters) && typeof (v as FibelData).kata === 'object';

/** Lädt die Fibel erst beim ersten Aufruf (hält den App-Start schlank). */
@Injectable({ providedIn: 'root' })
export class FibelService {
  private readonly http = inject(HttpClient);
  private readonly katas = inject(KataDataService);
  private readonly storage = inject(StorageService);

  readonly data = signal<FibelData | null>(null);
  /** Selbst importierte Kapitel (Reihenfolge = Reihenfolge des Imports) */
  private readonly custom = signal<StoredFibelChapter[]>(this.storage.read(KEY_CUSTOM, isStoredList) ?? []);
  readonly error = signal<string | null>(null);
  private loading: Promise<void> | null = null;

  /** Grundbestand + eigene Kapitel; eigene werden hinten angehängt und fortlaufend nummeriert */
  readonly chapters = computed<FibelChapter[]>(() => {
    const base = (this.data()?.chapters ?? []).map((c) => ({ ...c, entries: c.entries.map(withSearchText) }));
    let next = base.reduce((max, c) => Math.max(max, c.number), 0);
    const own = this.custom().map((c): FibelChapter => ({
      id: c.id,
      number: ++next,
      title: c.title,
      kanji: c.kanji,
      entries: c.entries.map(withSearchText),
      custom: true,
    }));
    return [...base, ...own];
  });
  readonly customCount = computed(() => this.custom().length);
  /** Letzter Suchbegriff – bleibt beim Wechsel zwischen Inhaltsverzeichnis und Kapitel erhalten */
  readonly query = signal('');

  load(): Promise<void> {
    this.loading ??= firstValueFrom(this.http.get<unknown>('data/fibel.json'))
      .then((d) => {
        if (!isFibel(d)) throw new Error('fibel.json hat ein unerwartetes Format');
        // Fehlende IDs/Nummern ergänzen (z. B. bei von Hand eingefügten Kapiteln) – Kata-Sprungziele sind reserviert
        const reserved = [KATA_OVERVIEW_ID, ...this.katas.katas().map((k) => kataEntryId(k.id))];
        this.data.set(normalizeFibelData(d, reserved));
        this.error.set(null);
      })
      .catch((e) => {
        console.error('Fibel konnte nicht geladen werden', e);
        this.error.set('Die Fibel konnte nicht geladen werden. Bitte Verbindung prüfen und neu laden.');
        this.loading = null; // erneuter Versuch möglich
      });
    return this.loading;
  }

  /** Kapitel per ID; 'kata' liefert das Kata-Kapitel, egal an welcher Stelle es steht */
  chapter(id: string | null | undefined): FibelChapter | undefined {
    if (id === FIBEL_KATA_CHAPTER) return this.chapters().find((c) => c.kata);
    return this.chapters().find((c) => c.id === id);
  }

  // ---------- Import / Export ----------

  /** JSON-Datei importieren: gültige Kapitel werden hinten angehängt (Nummer aus der Datei wird ignoriert). */
  importText(text: string, source?: string): FibelImportSummary {
    const chapters = this.chapters();
    const entryIds = new Set<string>([KATA_OVERVIEW_ID, ...this.katas.katas().map((k) => kataEntryId(k.id))]);
    chapters.forEach((c) => c.entries.forEach((e) => entryIds.add(e.id)));
    const result = parseFibelImport(text, { chapterIds: new Set(chapters.map((c) => c.id)), entryIds }, source);
    if (result.chapters.length) {
      this.custom.set([...this.custom(), ...result.chapters]);
      this.persist(result.warnings);
    }
    const added = result.chapters.map((c) => {
      const shown = this.chapter(c.id);
      return { id: c.id, number: shown?.number ?? 0, title: c.title };
    });
    return { added, errors: result.errors, warnings: result.warnings };
  }

  /** Export-Datei für die gewählten Kapitel (Reihenfolge wie in der Fibel, Nummern bleiben erhalten) */
  buildExport(ids: Iterable<string>): FibelExportFile {
    const wanted = new Set(ids);
    return buildFibelExport(this.chapters().filter((c) => wanted.has(c.id)), this.data()?.kata);
  }

  /** Gewählte Kapitel als JSON-Datei herunterladen */
  download(ids: Iterable<string>): void {
    const file = this.buildExport(ids);
    if (file.chapters.length) void downloadJson(exportFileName(file.chapters), file);
  }

  /** Eigene (importierte) Kapitel für die Datensicherung */
  exportCustom(): StoredFibelChapter[] {
    return this.custom();
  }

  /**
   * Eigene Kapitel aus einer Datensicherung übernehmen: Kapitel mit gleicher ID werden ersetzt (Platz bleibt),
   * neue hinten angehängt. Ungültige Kapitel aus der Datei lassen vorhandene unverändert.
   */
  restoreCustom(chapters: unknown[]): FibelImportSummary {
    const before = this.custom();
    const order = new Map(before.map((c, i) => [c.id, i]));
    const ids = new Set(chapters.map((c) => (c && typeof c === 'object' ? (c as { id?: unknown }).id : null)).filter((id): id is string => typeof id === 'string'));
    this.custom.set(before.filter((c) => !ids.has(c.id)));
    const res = this.importText(JSON.stringify({ chapters }), 'Datensicherung');
    // nicht übernommene (fehlerhafte) Kapitel: alte Fassung behalten
    const now = new Set(this.custom().map((c) => c.id));
    const kept = before.filter((c) => ids.has(c.id) && !now.has(c.id));
    const list = [...this.custom(), ...kept]
      .map((c, i) => ({ c, k: order.get(c.id) ?? before.length + i }))
      .sort((a, b) => a.k - b.k)
      .map((x) => x.c);
    this.custom.set(list);
    this.persist();
    return res;
  }

  /** Eigenes Kapitel löschen – nachfolgende eigene Kapitel rücken in der Nummerierung auf */
  removeChapter(id: string): void {
    this.custom.set(this.custom().filter((c) => c.id !== id));
    this.persist();
  }

  isCustom(id: string): boolean {
    return this.custom().some((c) => c.id === id);
  }

  private persist(warnings?: string[]): void {
    if (!this.storage.write(KEY_CUSTOM, this.custom())) {
      warnings?.push('Der Browser-Speicher ist voll oder nicht verfügbar – die Kapitel gelten nur bis zum Schließen der App.');
    }
  }

  /** Suchindex über alle Einträge – Kata-Einträge mit den Stammdaten aus der App */
  private readonly index = computed<IndexItem[]>(() => {
    const d = this.data();
    if (!d) return [];
    const items: IndexItem[] = [];
    for (const c of this.chapters()) {
      for (const e of c.entries) {
        items.push({
          chapterId: c.id,
          chapterNumber: c.number,
          entryId: e.id,
          title: e.title,
          kanji: e.kanji,
          text: [e.subtitle, e.text].filter(Boolean).join(' – '),
          haystack: normalize(`${e.title} ${e.subtitle} ${e.kanji} ${e.text}`),
        });
      }
      if (c.kata) {
        items.push({
          chapterId: c.id,
          chapterNumber: c.number,
          entryId: KATA_OVERVIEW_ID,
          title: 'Übersicht aller Kata',
          kanji: '一覧',
          text: 'Tabelle aller Shotokan-Kata mit Kanji, Bedeutung, Dauer, Moves und Embusen',
          haystack: normalize('übersicht tabelle kata liste embusen moves dauer'),
        });
        for (const k of this.katas.katas()) {
          const t = d.kata[k.id];
          const text = [t?.subtitle, t?.description, k.meaning, k.info].filter(Boolean).join(' – ');
          items.push({
            chapterId: c.id,
            chapterNumber: c.number,
            entryId: kataEntryId(k.id),
            title: k.name,
            kanji: k.kanji,
            text,
            haystack: normalize(`${k.name} kata ${k.kanji} ${text}`),
          });
        }
      }
    }
    return items;
  });

  search(query: string, limit = 40): FibelSearchHit[] {
    const tokens = tokenize(query);
    if (!tokens.length) return [];
    return this.index()
      .filter((i) => matchesAll(i.haystack, tokens))
      .map((i) => ({
        // Treffer im Titel zuerst
        score: tokens.every((t) => normalize(i.title).includes(t)) ? 0 : 1,
        hit: {
          chapterId: i.chapterId,
          chapterNumber: i.chapterNumber,
          entryId: i.entryId,
          title: i.title,
          kanji: i.kanji,
          snippet: snippet(i.text, tokens),
        },
      }))
      .sort((a, b) => a.score - b.score)
      .slice(0, limit)
      .map((x) => x.hit);
  }
}
