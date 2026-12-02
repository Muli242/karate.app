import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Kata } from '../models/kata.model';
import { isKataRecord, toKata } from '../utils/kata.utils';

/** Lädt die Kata-Daten einmalig aus public/data/katas.json (einzige Datenquelle). */
@Injectable({ providedIn: 'root' })
export class KataDataService {
  private readonly http = inject(HttpClient);

  readonly katas = signal<readonly Kata[]>([]);
  readonly error = signal<string | null>(null);
  readonly sortedByName = computed(() => [...this.katas()].sort((a, b) => a.name.localeCompare(b.name, 'de')));

  private readonly byIdMap = computed(() => new Map(this.katas().map((k) => [k.id, k])));

  async load(): Promise<void> {
    try {
      const data = await firstValueFrom(this.http.get<unknown>('data/katas.json'));
      if (!Array.isArray(data)) throw new Error('katas.json enthält keine Liste');
      const valid = data.filter(isKataRecord);
      if (valid.length !== data.length) {
        console.warn(`${data.length - valid.length} ungültige Kata-Einträge übersprungen`);
      }
      this.katas.set(valid.map(toKata));
      this.error.set(valid.length ? null : 'Es wurden keine Katas gefunden.');
    } catch (e) {
      console.error('Kata-Daten konnten nicht geladen werden', e);
      this.error.set('Die Kata-Daten konnten nicht geladen werden. Bitte Verbindung prüfen und neu laden.');
    }
  }

  byId(id: string | null | undefined): Kata | undefined {
    return id ? this.byIdMap().get(id) : undefined;
  }
}
