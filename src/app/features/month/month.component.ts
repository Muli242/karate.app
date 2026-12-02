import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Router } from '@angular/router';
import { KataDataService } from '../../core/services/kata-data.service';
import { PreferencesService } from '../../core/services/preferences.service';
import { monthKey, monthLabel } from '../../core/utils/month.utils';

@Component({
  selector: 'app-month',
  standalone: true,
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

  /** Frühere Monate, neueste zuerst (max. 12) */
  protected readonly history = computed(() =>
    Object.entries(this.prefs.kataOfMonth())
      .filter(([m]) => m < this.month)
      .sort(([a], [b]) => b.localeCompare(a))
      .slice(0, 12)
      .map(([m, id]) => ({ month: monthLabel(m), name: this.data.byId(id)?.name ?? id })),
  );

  protected onSelect(event: Event): void {
    const id = (event.target as HTMLSelectElement).value;
    this.prefs.setKataOfMonth(this.month, id || null);
  }

  protected practice(): void {
    const k = this.selected();
    void this.router.navigate(['/kata'], { queryParams: k ? { kata: k.id } : {} });
  }
}
