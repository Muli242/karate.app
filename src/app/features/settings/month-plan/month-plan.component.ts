import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { KataDataService } from '../../../core/services/kata-data.service';
import { PreferencesService } from '../../../core/services/preferences.service';
import { downloadJson, readTextFile } from '../../../core/utils/file.utils';
import { buildMonthPlanExport, fillRandom, monthsOfYear, parseMonthPlanImport } from '../../../core/utils/month-plan.utils';
import { monthKey, monthLabel } from '../../../core/utils/month.utils';

/**
 * Kata des Monats – Jahresplan (Einstellungen → Kata des Monats):
 * Monate im Voraus planen, vergangene Monate (Historie) nachtragen oder ändern, als JSON exportieren und importieren.
 * Jede Änderung wird sofort gespeichert.
 */
@Component({
  selector: 'app-month-plan',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './month-plan.component.html',
  styleUrl: './month-plan.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'route-host' },
})
export class MonthPlanComponent {
  private readonly prefs = inject(PreferencesService);
  protected readonly data = inject(KataDataService);

  protected readonly current = monthKey();
  private readonly thisYear = new Date().getFullYear();
  protected readonly year = signal(this.thisYear);

  protected readonly rows = computed(() => {
    const plan = this.prefs.kataOfMonth();
    return monthsOfYear(this.year()).map((m) => ({
      month: m,
      label: monthLabel(m).replace(/\s\d{4}$/, ''),
      kataId: plan[m] ?? '',
      past: m < this.current,
      now: m === this.current,
    }));
  });

  protected readonly plannedInYear = computed(() => this.rows().filter((r) => r.kataId).length);

  /** Historie: alle vergangenen Monate mit Kata, neueste zuerst */
  protected readonly history = computed(() =>
    Object.entries(this.prefs.kataOfMonth())
      .filter(([m]) => m < this.current)
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([m, id]) => ({ month: m, label: monthLabel(m), year: Number(m.slice(0, 4)), name: this.data.byId(id)?.name ?? id })),
  );

  protected readonly info = signal<string | null>(null);
  protected readonly errors = signal<string[]>([]);
  protected readonly warnings = signal<string[]>([]);

  protected setYear(delta: number): void {
    this.year.set(Math.min(this.thisYear + 10, Math.max(this.thisYear - 30, this.year() + delta)));
    this.clearMessages();
  }

  protected goTo(year: number): void {
    this.year.set(year);
    this.clearMessages();
  }

  protected onSelect(month: string, event: Event): void {
    this.prefs.setKataOfMonth(month, (event.target as HTMLSelectElement).value || null);
  }

  /** Leere Monate ab jetzt (bzw. ab Jahresbeginn bei Folgejahren) zufällig füllen – Auswahl wie im Zufallsgenerator */
  protected fillYear(): void {
    const excluded = this.prefs.excluded();
    let pool = this.data.katas().map((k) => k.id).filter((id) => !excluded.has(id));
    if (!pool.length) pool = this.data.katas().map((k) => k.id);
    const months = monthsOfYear(this.year());
    const before = this.prefs.kataOfMonth();
    const next = fillRandom(before, months, this.current, pool);
    const added = Object.fromEntries(months.filter((m) => next[m] && !before[m]).map((m) => [m, next[m]]));
    const n = Object.keys(added).length;
    this.clearMessages();
    if (!n) {
      this.info.set('Keine freien Monate (ab dem aktuellen Monat) in diesem Jahr.');
      return;
    }
    this.prefs.mergeKataOfMonth(added);
    this.info.set(`${n} ${n === 1 ? 'Monat' : 'Monate'} zufällig belegt – jederzeit änderbar.`);
  }

  protected clearYear(): void {
    const filled = this.rows().filter((r) => r.kataId && !r.past);
    if (!filled.length) return;
    if (!confirm(`Die ${filled.length} geplanten Monate ab ${monthLabel(this.current)} in ${this.year()} leeren? Vergangene Monate bleiben.`)) return;
    for (const r of filled) this.prefs.setKataOfMonth(r.month, null);
    this.clearMessages();
  }

  protected export(): void {
    const file = buildMonthPlanExport(this.prefs.kataOfMonth(), (id) => this.data.byId(id)?.name);
    if (!file.months.length) {
      this.clearMessages();
      this.info.set('Noch nichts geplant – es gibt nichts zu exportieren.');
      return;
    }
    void downloadJson('kata-des-monats.json', file);
  }

  protected async onImport(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    this.clearMessages();
    try {
      const res = parseMonthPlanImport(await readTextFile(file), this.data.katas());
      this.errors.set(res.errors);
      this.warnings.set(res.warnings);
      const entries = Object.entries(res.months);
      if (!entries.length) return;
      const old = this.prefs.kataOfMonth();
      const changed = entries.filter(([m, id]) => old[m] && old[m] !== id).length;
      if (changed && !confirm(`${changed} bereits geplante Monate werden durch die Datei überschrieben. Fortfahren?`)) return;
      this.prefs.mergeKataOfMonth(res.months);
      this.info.set(`${entries.length} Monate importiert${changed ? `, davon ${changed} überschrieben` : ''}.`);
      const first = entries.map(([m]) => m).sort()[0];
      if (first) this.year.set(Number(first.slice(0, 4)));
    } catch (e) {
      this.errors.set([(e as Error).message]);
    }
  }

  private clearMessages(): void {
    this.info.set(null);
    this.errors.set([]);
    this.warnings.set([]);
  }
}
