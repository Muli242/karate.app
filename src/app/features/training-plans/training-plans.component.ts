import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

/** Platzhalter: Abschnitt „Trainingspläne“ (komplette Trainingseinheiten für das Dojo) – Inhalt folgt im nächsten Update */
@Component({
  selector: 'app-training-plans',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'route-host' },
  template: `
    <div class="page">
      <section class="panel">
        <span class="kanji" lang="ja" aria-hidden="true">道場</span>
        <h2>Trainingspläne</h2>
        <p class="lead">Komplette Trainingspläne für das Training im Dojo</p>
        <p class="muted">Dieser Bereich ist in Vorbereitung und kommt mit dem nächsten Update.</p>
        <p class="muted small">
          Kihon no Kata, Kihon Kumite und Bunkai findest du weiterhin unter
          <a routerLink="/formen">Formen &amp; Anwendung</a>.
        </p>
      </section>
    </div>
  `,
  styles: `
    .panel { text-align: center; }
    .kanji { display: block; font-family: var(--font-kanji); font-size: 2.5rem; color: var(--kanji-accent, var(--accent-text)); }
    h2 { margin: 0.5rem 0 0.25rem; }
    .lead { margin-bottom: 1rem; font-weight: 600; }
    .small { margin-top: 0.75rem; font-size: 0.85rem; }
    a { color: var(--accent-text); }
  `,
})
export class TrainingPlansComponent {}
