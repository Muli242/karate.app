import { Injectable, computed, inject, signal } from '@angular/core';
import { Kata } from '../models/kata.model';
import { KataPool } from '../utils/kata-pool';
import { monthKey } from '../utils/month.utils';
import { KataDataService } from './kata-data.service';
import { PreferencesService } from './preferences.service';

/**
 * Zustand des Kata-Trainers. Liegt im Root-Injector, damit die aktuelle Kata
 * und der Zufalls-Pool beim Wechsel zwischen den Ansichten erhalten bleiben.
 */
@Injectable({ providedIn: 'root' })
export class KataTrainerService {
  private readonly data = inject(KataDataService);
  private readonly prefs = inject(PreferencesService);
  private readonly pool = new KataPool();

  readonly currentId = signal<string | null>(null);
  readonly current = computed<Kata | undefined>(() => this.data.byId(this.currentId()));

  /** Katas im Zufallsgenerator; sind alle abgewählt, werden alle verwendet. */
  readonly activeIds = computed(() => {
    const excluded = this.prefs.excluded();
    const all = this.data.katas().map((k) => k.id);
    const active = all.filter((id) => !excluded.has(id));
    return active.length ? active : all;
  });

  readonly monthKataId = computed(() => this.prefs.kataOfMonth()[monthKey()] ?? null);

  private poolSource: readonly string[] | null = null;

  /** Nächste Zufalls-Kata bestimmen (ohne sie anzuzeigen). */
  drawNext(): Kata | undefined {
    this.syncPool();
    return this.data.byId(this.pool.next());
  }

  setCurrent(kata: Kata): void {
    this.syncPool();
    this.pool.markShown(kata.id);
    this.currentId.set(kata.id);
  }

  /** Filter geändert (neue computed-Referenz) -> Pool neu aufbauen. */
  private syncPool(): void {
    const ids = this.activeIds();
    if (ids !== this.poolSource) {
      this.pool.setIds(ids);
      this.poolSource = ids;
    }
  }
}
