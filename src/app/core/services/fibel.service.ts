import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  FibelChapter,
  FibelData,
  FibelSearchHit,
  KATA_OVERVIEW_ID,
  kataEntryId,
} from '../models/fibel.model';
import { matchesAll, normalize, snippet, tokenize } from '../utils/search.utils';
import { KataDataService } from './kata-data.service';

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

  readonly data = signal<FibelData | null>(null);
  readonly error = signal<string | null>(null);
  private loading: Promise<void> | null = null;

  readonly chapters = computed(() => this.data()?.chapters ?? []);
  /** Letzter Suchbegriff – bleibt beim Wechsel zwischen Inhaltsverzeichnis und Kapitel erhalten */
  readonly query = signal('');

  load(): Promise<void> {
    this.loading ??= firstValueFrom(this.http.get<unknown>('data/fibel.json'))
      .then((d) => {
        if (!isFibel(d)) throw new Error('fibel.json hat ein unerwartetes Format');
        this.data.set(d);
        this.error.set(null);
      })
      .catch((e) => {
        console.error('Fibel konnte nicht geladen werden', e);
        this.error.set('Die Fibel konnte nicht geladen werden. Bitte Verbindung prüfen und neu laden.');
        this.loading = null; // erneuter Versuch möglich
      });
    return this.loading;
  }

  chapter(id: string | null | undefined): FibelChapter | undefined {
    return this.chapters().find((c) => c.id === id);
  }

  /** Suchindex über alle Einträge – Kata-Einträge mit den Stammdaten aus der App */
  private readonly index = computed<IndexItem[]>(() => {
    const d = this.data();
    if (!d) return [];
    const items: IndexItem[] = [];
    for (const c of d.chapters) {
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
