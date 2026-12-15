import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ORIENTATIONS, OrientationMode, OrientationService } from '../../core/native/orientation.service';
import { KataDataService } from '../../core/services/kata-data.service';
import { PreferencesService } from '../../core/services/preferences.service';
import { monthKey } from '../../core/utils/month.utils';
import { ThemePickerComponent } from '../../shared/theme-picker/theme-picker.component';

/**
 * Auswahl der Katas für den Zufallsgenerator.
 * Änderungen werden in einer Arbeitskopie gehalten und erst mit "Speichern" übernommen
 * (in der alten App wurde der Zustand schon beim Anklicken verändert, auch ohne Speichern).
 */
@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [ThemePickerComponent, RouterLink],
  templateUrl: './settings.component.html',
  styleUrl: './settings.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SettingsComponent {
  private readonly router = inject(Router);
  private readonly prefs = inject(PreferencesService);
  protected readonly data = inject(KataDataService);
  protected readonly ori = inject(OrientationService);
  protected readonly orientations = ORIENTATIONS;

  protected readonly included = signal<ReadonlySet<string>>(
    new Set(
      this.data
        .katas()
        .map((k) => k.id)
        .filter((id) => !this.prefs.excluded().has(id)),
    ),
  );

  protected readonly count = computed(() => this.included().size);

  /** Kurzinfo für den Eintrag „Kata des Monats“ */
  protected readonly monthSummary = computed(() => {
    const plan = this.prefs.kataOfMonth();
    const now = monthKey();
    const current = this.data.byId(plan[now])?.name;
    const ahead = Object.keys(plan).filter((m) => m > now).length;
    return `${current ? `Aktuell: ${current}` : 'Aktueller Monat noch offen'} · ${ahead} ${ahead === 1 ? 'Monat' : 'Monate'} im Voraus geplant`;
  });
  protected readonly total = computed(() => this.data.katas().length);

  protected setOrientation(e: Event): void {
    this.ori.set((e.target as HTMLSelectElement).value as OrientationMode);
  }

  protected toggle(id: string): void {
    const next = new Set(this.included());
    if (next.has(id)) next.delete(id);
    else next.add(id);
    this.included.set(next);
  }

  protected selectAll(): void {
    this.included.set(new Set(this.data.katas().map((k) => k.id)));
  }

  protected selectNone(): void {
    this.included.set(new Set());
  }

  protected save(): void {
    const inc = this.included();
    this.prefs.setExcluded(this.data.katas().filter((k) => !inc.has(k.id)).map((k) => k.id));
    void this.router.navigate(['/kata']);
  }

  protected cancel(): void {
    void this.router.navigate(['/kata']);
  }
}
