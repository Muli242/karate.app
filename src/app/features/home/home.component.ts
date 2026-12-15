import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { KataDataService } from '../../core/services/kata-data.service';
import { KataTrainerService } from '../../core/services/kata-trainer.service';
import { PlanStoreService } from '../../core/services/plan-store.service';
import { monthLabel, monthKey } from '../../core/utils/month.utils';

interface Tile {
  path: string;
  kanji: string;
  title: string;
  text: string;
  meta: string;
}

/** Startseite: Auswahl der Hauptfunktionen */
@Component({
  selector: 'app-home',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './home.component.html',
  styleUrl: './home.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'route-host' },
})
export class HomeComponent {
  private readonly katas = inject(KataDataService);
  private readonly plans = inject(PlanStoreService);
  private readonly trainer = inject(KataTrainerService);

  protected readonly monthKata = computed(() => this.katas.byId(this.trainer.monthKataId()));
  protected readonly monthName = monthLabel(monthKey());

  protected readonly tiles = computed<Tile[]>(() => {
    const planCount = this.plans.plans().length;
    return [
      {
        path: '/kata',
        kanji: '形',
        title: 'Kata-Zufallsgenerator',
        text: 'Zufällige Kata mit Bedeutung, Embusen, Videos und Ablauf-PDF.',
        meta: `${this.katas.katas().length} Kata`,
      },
      {
        path: '/formen',
        kanji: '稽古',
        title: 'Formen & Anwendung',
        text: 'Kihon- und Bunkai-Pläne ansehen, in Ordnern sortieren, bearbeiten und neu erstellen.',
        meta: planCount ? `${planCount} ${planCount === 1 ? 'Plan' : 'Pläne'}` : 'Plan importieren oder anlegen',
      },
      {
        path: '/fibel',
        kanji: '書',
        title: 'Karate-Fibel',
        text: 'Nachschlagewerk: Etikette, Stände, Fußarbeit, Prinzipien, Bunkai und alle Kata.',
        meta: 'mit Suche',
      },
    ];
  });

  protected readonly greeting = (() => {
    const h = new Date().getHours();
    return h < 11 ? 'Guten Morgen' : h < 18 ? 'Hallo' : 'Guten Abend';
  })();
}
