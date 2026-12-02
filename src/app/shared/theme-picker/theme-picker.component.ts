import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { ThemeService } from '../../core/services/theme.service';

/** Auswahl des Designs – im Menü kompakt, in den Einstellungen mit Beschreibung */
@Component({
  selector: 'app-theme-picker',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="picker" [class.compact]="compact()" role="radiogroup" aria-label="Design der App">
      @for (t of theme.themes; track t.id) {
        <button type="button" class="option" role="radio" [attr.aria-checked]="theme.current() === t.id"
          [class.active]="theme.current() === t.id" (click)="theme.set(t.id)" [title]="t.description">
          <span class="swatch" aria-hidden="true" [style.background]="t.swatch[0]">
            <span class="swatch-card" [style.background]="t.swatch[1]"></span>
            <span class="swatch-dot" [style.background]="t.swatch[2]"></span>
          </span>
          <span class="text">
            <span class="label">{{ t.label }}</span>
            @if (!compact()) {
              <span class="desc">{{ t.description }}</span>
            }
          </span>
        </button>
      }
    </div>
  `,
  styles: `
    .picker { display: grid; gap: 0.5rem; }
    .picker.compact { grid-template-columns: repeat(3, 1fr); }
    .option {
      display: flex; align-items: center; gap: 0.75rem; padding: 0.55rem 0.7rem;
      border: 1px solid var(--border); border-radius: var(--radius-md);
      background: var(--surface); color: var(--text); font: inherit; text-align: left; cursor: pointer;
      transition: border-color 0.2s ease, box-shadow 0.2s ease;
    }
    .compact .option { flex-direction: column; gap: 0.35rem; padding: 0.6rem 0.4rem; text-align: center; }
    .option:hover { border-color: var(--accent); }
    .option.active { border-color: var(--accent); box-shadow: 0 0 0 2px var(--accent-glow); }
    .swatch {
      position: relative; flex-shrink: 0; width: 2.6rem; height: 2.6rem; overflow: hidden;
      border: 1px solid rgb(127 127 127 / 0.35); border-radius: 50%;
    }
    .swatch-card { position: absolute; left: 22%; top: 30%; width: 56%; height: 40%; border-radius: 3px; }
    .swatch-dot { position: absolute; right: 18%; bottom: 14%; width: 26%; height: 26%; border-radius: 50%; }
    .text { display: flex; flex-direction: column; min-width: 0; }
    .label { font-size: 0.9rem; font-weight: 600; }
    .compact .label { font-size: 0.75rem; letter-spacing: 0; text-transform: none; }
    .desc { color: var(--text-muted); font-size: 0.8rem; }
    .active .label::after { content: ' ✓'; color: var(--accent-text); }
  `,
})
export class ThemePickerComponent {
  protected readonly theme = inject(ThemeService);
  readonly compact = input(false);
}
