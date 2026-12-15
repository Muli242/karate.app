import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { KataDataService } from '../../core/services/kata-data.service';
import { PreferencesService } from '../../core/services/preferences.service';
import { monthKey, monthLabel } from '../../core/utils/month.utils';

/** Anzeige der aktuellen Kata des Monats – geplant und geändert wird unter Einstellungen → Kata des Monats */

@Component({
  selector: 'app-month',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './month.component.html',
  styleUrl: './month.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'route-host' },
})
export class MonthComponent {
  private readonly router = inject(Router);
  private readonly prefs = inject(PreferencesService);
  protected readonly data = inject(KataDataService);

  protected readonly month = monthKey();
  protected readonly monthLabel = monthLabel(this.month);

  protected readonly selected = computed(() => this.data.byId(this.prefs.kataOfMonth()[this.month]));

  /** Vorschau auf den nächsten Monat, falls schon geplant */
  protected readonly next = computed(() => {
    const d = new Date();
    const m = monthKey(new Date(d.getFullYear(), d.getMonth() + 1, 1));
    const k = this.data.byId(this.prefs.kataOfMonth()[m]);
    return k ? { month: monthLabel(m), name: k.name } : null;
  });

  /** Frühere Monate, neueste zuerst (max. 12) */
  protected readonly history = computed(() =>
    Object.entries(this.prefs.kataOfMonth())
      .filter(([m]) => m < this.month)
      .sort(([a], [b]) => b.localeCompare(a))
      .slice(0, 12)
      .map(([m, id]) => ({ month: monthLabel(m), name: this.data.byId(id)?.name ?? id })),
  );

  protected practice(): void {
    const k = this.selected();
    void this.router.navigate(['/kata'], { queryParams: k ? { kata: k.id } : {} });
  }
}
