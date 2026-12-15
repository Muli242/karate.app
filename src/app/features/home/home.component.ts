import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { KataDataService } from '../../core/services/kata-data.service';
import { KataTrainerService } from '../../core/services/kata-trainer.service';
import { DojoPlanStoreService } from '../../core/services/dojo-plan-store.service';
import { PlanStoreService } from '../../core/services/plan-store.service';
import { formatDate } from '../../core/utils/dojo-plan.utils';
import { monthLabel, monthKey } from '../../core/utils/month.utils';

interface Tile {
  path: string;
  kanji: string;
  title: string;
  /** erste, betonte Zeile */
  lead: string;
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
  private readonly dojo = inject(DojoPlanStoreService);
  private readonly trainer = inject(KataTrainerService);

  protected readonly monthKata = computed(() => this.katas.byId(this.trainer.monthKataId()));
  protected readonly monthName = monthLabel(monthKey());

  protected readonly tiles = computed<Tile[]>(() => {
    const planCount = this.plans.plans().length;
    const dojoCount = this.dojo.plans().length;
    const next = this.dojo.next();
    const dojoMeta = dojoCount
      ? `${dojoCount} ${dojoCount === 1 ? 'Plan' : 'Pläne'}${next ? ` · nächstes Training ${formatDate(next.plan.date)}` : ''}`
      : 'Plan anlegen oder importieren';
    return [
      {
        path: '/kata',
        kanji: '形',
        title: 'Kata Trainer',
        lead: 'Zufallsgenerator für das Kata Training',
        text: 'Bedeutung, Embusen, Videos und Ablauf',
        meta: `${this.katas.katas().length} Kata`,
      },
      {
        path: '/formen',
        kanji: '分解',
        title: 'Formen & Anwendung',
        lead: 'Kihon no Kata, Kihon Kumite, Bunkai',
        text: 'Abläufe und Anwendungen detailliert erklärt',
        meta: planCount ? `${planCount} ${planCount === 1 ? 'Plan' : 'Pläne'}` : 'Plan importieren oder anlegen',
      },
      {
        path: '/trainingsplaene',
        kanji: '稽古',
        title: 'Trainingspläne',
        lead: 'Komplette Trainingspläne für das Training im Dojo',
        text: '',
        meta: dojoMeta,
      },
      {
        path: '/fibel',
        kanji: '書',
        title: 'Karate-Fibel',
        lead: 'Nachschlagewerk',
        text: 'Etikette, Stände, Fußarbeit, Prinzipien, Bunkai und alle Kata',
        meta: 'Mit Suche',
      },
    ];
  });

  protected readonly greeting = (() => {
    const h = new Date().getHours();
    return h < 11 ? 'Guten Morgen' : h < 18 ? 'Hallo' : 'Guten Abend';
  })();
}
