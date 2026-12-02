import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Rote Fehler-Box und gelbe Hinweis-Box (wie im Loader) */
@Component({
  selector: 'app-plan-notices',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (errors().length) {
      <div class="notice notice-error" role="alert">
        <h4>⚠️ {{ errorTitle() }}</h4>
        <ul>
          @for (e of errors(); track $index) {
            <li>{{ e }}</li>
          }
        </ul>
      </div>
    }
    @if (warnings().length) {
      <div class="notice notice-warn" role="status">
        <h4>{{ warnTitle() }}</h4>
        <ul>
          @for (w of warnings(); track $index) {
            <li>{{ w }}</li>
          }
        </ul>
      </div>
    }
  `,
  styles: `
    .notice {
      margin-bottom: 0.75rem;
      padding: 0.75rem 0.9rem;
      border-left: 4px solid;
      border-radius: var(--radius-sm);
      font-size: 0.88rem;
    }
    h4 { margin: 0 0 0.35rem; font-size: 0.92rem; }
    ul { margin: 0; padding-left: 1.1rem; }
    li + li { margin-top: 0.2rem; }
    .notice-error { border-color: var(--danger); background: var(--danger-bg); color: var(--danger-text); }
    .notice-warn { border-color: var(--warn); background: var(--warn-bg); color: var(--warn-text); }
  `,
})
export class PlanNoticesComponent {
  readonly errors = input<readonly string[]>([]);
  readonly warnings = input<readonly string[]>([]);
  readonly errorTitle = input('Fehler in der JSON-Datei gefunden:');
  readonly warnTitle = input('Hinweise (der Plan wird trotzdem verwendet):');
}
