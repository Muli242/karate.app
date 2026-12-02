import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { KATA_OVERVIEW_ID, kataEntryId } from '../../../core/models/fibel.model';
import { FibelService } from '../../../core/services/fibel.service';
import { KataDataService } from '../../../core/services/kata-data.service';

/** Karate-Fibel: Deckblatt, Suche und Inhaltsverzeichnis */
@Component({
  selector: 'app-fibel-toc',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './fibel-toc.component.html',
  styleUrl: './fibel-toc.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'route-host' },
})
export class FibelTocComponent implements OnInit {
  protected readonly fibel = inject(FibelService);
  protected readonly katas = inject(KataDataService);

  protected readonly query = this.fibel.query;
  protected readonly expanded = signal<ReadonlySet<string>>(new Set());
  protected readonly coverFailed = signal(false);

  protected readonly hits = computed(() => (this.query().trim().length >= 2 ? this.fibel.search(this.query()) : []));
  protected readonly searching = computed(() => this.query().trim().length >= 2);

  protected readonly KATA_OVERVIEW_ID = KATA_OVERVIEW_ID;
  protected readonly kataEntryId = kataEntryId;

  ngOnInit(): void {
    void this.fibel.load();
  }

  protected onQuery(e: Event): void {
    this.query.set((e.target as HTMLInputElement).value);
  }

  protected clear(input: HTMLInputElement): void {
    this.query.set('');
    input.value = '';
    input.focus();
  }

  protected toggle(chapterId: string): void {
    const next = new Set(this.expanded());
    if (next.has(chapterId)) next.delete(chapterId);
    else next.add(chapterId);
    this.expanded.set(next);
  }

  protected reload(): void {
    void this.fibel.load();
  }
}
