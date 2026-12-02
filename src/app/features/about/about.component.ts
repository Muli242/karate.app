import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { APP_NAME, APP_VERSION } from '../../core/version';

@Component({
  selector: 'app-about',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'route-host' },
  template: `
    <div class="page">
      <section class="panel">
        <h2>Über diese App</h2>
        <p>
          Der {{ name }} hilft Karateka, ihr Repertoire an Shotokan-Kata zu festigen und durch das
          Zufallsprinzip Abwechslung ins tägliche Training zu bringen.
        </p>

        <div class="divider"></div>

        <h3>Shotokan Karate</h3>
        <p>
          Shotokan ist einer der weltweit am weitesten verbreiteten Karatestile. Er geht auf Gichin Funakoshi
          (1868–1957) und seinen Sohn Gigō Funakoshi zurück.
        </p>
        <p>
          Die Kata im Shotokan zeichnen sich durch tiefe, kraftvolle Stände und lineare Techniken aus. Jede Kata hat
          ihren eigenen Charakter – von den Heian-Formen bis zu fortgeschrittenen Kata wie Unsu oder Gojūshiho.
        </p>

        <div class="divider"></div>

        <h3>Anleitung</h3>
        <ul>
          <li><strong>Nächste Kata:</strong> Button antippen, auf der Karte nach links/rechts wischen oder Pfeiltasten nutzen.</li>
          <li><strong>Details:</strong> Karte antippen – auf der Rückseite findest du Beschreibung, Videos, Bunkai und den Ablauf als PDF.</li>
          <li><strong>Filter:</strong> In den <a routerLink="/einstellungen">Einstellungen</a> legst du fest, welche Kata der Zufallsgenerator vorschlägt.</li>
          <li><strong>Kata des Monats:</strong> Eine Kata für den ganzen Monat festlegen; sie wird im Trainer markiert.</li>
          <li><strong>Trainingspläne:</strong> Kihon- und Bunkai-Pläne als JSON importieren, ansehen, bearbeiten und neu erstellen (Menü → <a routerLink="/plaene">Trainingspläne</a>).</li>
          <li><strong>Karate-Fibel:</strong> Nachschlagewerk mit Suche – Etikette, Stände, Fußarbeit, Prinzipien, Bunkai und alle Kata (Menü → <a routerLink="/fibel">Karate-Fibel</a>).</li>
          <li><strong>Offline:</strong> Als App installiert, funktioniert der Trainer auch ohne Internet. PDFs stehen offline zur Verfügung, sobald sie einmal geöffnet wurden.</li>
        </ul>

        <a class="btn btn-primary btn-block" routerLink="/kata">Zurück zum Trainer</a>
        <p class="version">Version {{ version }}</p>
      </section>
    </div>
  `,
  styles: `
    a:not(.btn) { color: var(--accent-text); }
    .btn { margin-top: 0.5rem; text-decoration: none; }
    .version {
      margin-top: 1.5rem;
      padding-top: 1.25rem;
      border-top: 1px solid color-mix(in srgb, var(--text) 5%, transparent);
      font-size: 0.8rem;
      text-align: center;
      opacity: 0.5;
    }
  `,
})
export class AboutComponent {
  protected readonly name = APP_NAME;
  protected readonly version = APP_VERSION;
}
