import { Injectable, inject, signal } from '@angular/core';
import { slugify } from '../utils/kata.utils';
import { monthKey } from '../utils/month.utils';
import { StorageService } from './storage.service';

const KEY_EXCLUDED = 'kdt.excludedKatas';
const KEY_MONTH = 'kdt.kataOfMonth';
// Schlüssel der alten Vanilla-JS-App (werden einmalig übernommen)
const LEGACY_PREFS = 'kata_preferences';
const LEGACY_MONTH = 'kata_of_the_month';

const isStringArray = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string');
const isStringRecord = (v: unknown): v is Record<string, string> =>
  !!v && typeof v === 'object' && !Array.isArray(v) && Object.values(v).every((x) => typeof x === 'string');
const isBoolRecord = (v: unknown): v is Record<string, boolean> =>
  !!v && typeof v === 'object' && !Array.isArray(v) && Object.values(v).every((x) => typeof x === 'boolean');
const isLegacyMonth = (v: unknown): v is { name: string; month: string } =>
  !!v && typeof v === 'object' && typeof (v as { name?: unknown }).name === 'string' &&
  typeof (v as { month?: unknown }).month === 'string';

@Injectable({ providedIn: 'root' })
export class PreferencesService {
  private readonly storage = inject(StorageService);

  /** IDs der Katas, die im Zufallsgenerator NICHT vorkommen sollen. */
  readonly excluded = signal<ReadonlySet<string>>(new Set());
  /** Kata des Monats je Monat: { "2026-12": "jion", ... } */
  readonly kataOfMonth = signal<Readonly<Record<string, string>>>({});

  constructor() {
    this.migrateLegacy();
    this.excluded.set(new Set(this.storage.read(KEY_EXCLUDED, isStringArray) ?? []));
    this.kataOfMonth.set(this.storage.read(KEY_MONTH, isStringRecord) ?? {});
  }

  setExcluded(ids: Iterable<string>): void {
    const set = new Set(ids);
    this.excluded.set(set);
    this.storage.write(KEY_EXCLUDED, [...set]);
  }

  setKataOfMonth(month: string, kataId: string | null): void {
    const next = { ...this.kataOfMonth() };
    if (kataId) next[month] = kataId;
    else delete next[month];
    this.kataOfMonth.set(next);
    this.storage.write(KEY_MONTH, next);
  }

  /** Mehrere Monate auf einmal setzen (Import, zufälliges Auffüllen); vorhandene andere Monate bleiben */
  mergeKataOfMonth(months: Readonly<Record<string, string>>): void {
    const next = { ...this.kataOfMonth(), ...months };
    this.kataOfMonth.set(next);
    this.storage.write(KEY_MONTH, next);
  }

  private migrateLegacy(): void {
    const oldPrefs = this.storage.read(LEGACY_PREFS, isBoolRecord);
    if (oldPrefs && this.storage.read(KEY_EXCLUDED, isStringArray) === null) {
      const ids = Object.entries(oldPrefs).filter(([, ignore]) => ignore).map(([name]) => slugify(name));
      this.storage.write(KEY_EXCLUDED, ids);
    }
    const oldMonth = this.storage.read(LEGACY_MONTH, isLegacyMonth);
    if (oldMonth && this.storage.read(KEY_MONTH, isStringRecord) === null) {
      // Alte App speicherte den Monat als lokalisierten Text ("Dezember 2026")
      const current = new Date().toLocaleString('de-DE', { month: 'long', year: 'numeric' });
      if (oldMonth.month === current) {
        this.storage.write(KEY_MONTH, { [monthKey()]: slugify(oldMonth.name) });
      }
    }
    this.storage.remove(LEGACY_PREFS);
    this.storage.remove(LEGACY_MONTH);
  }
}
