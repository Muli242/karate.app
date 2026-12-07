import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnInit,
  ViewEncapsulation,
  computed,
  effect,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { KATA_OVERVIEW_ID, fibelAnchor, kataEntryId } from '../../../core/models/fibel.model';
import { FibelService } from '../../../core/services/fibel.service';
import { KataDataService } from '../../../core/services/kata-data.service';
import { KataTrainerService } from '../../../core/services/kata-trainer.service';
import { EmbusenIconComponent } from '../../../shared/embusen-icon/embusen-icon.component';
import { IconComponent } from '../../../shared/icon/icon.component';

/**
 * Kapitelseite der Fibel. ViewEncapsulation.None, weil die Eintragsinhalte per [innerHTML]
 * eingefügt werden – alle Styles sind daher unter .fibel-chapter gekapselt.
 */
@Component({
  selector: 'app-fibel-chapter',
  standalone: true,
  imports: [RouterLink, EmbusenIconComponent, IconComponent],
  templateUrl: './fibel-chapter.component.html',
  styleUrl: './fibel-chapter.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: { class: 'route-host' },
})
export class FibelChapterComponent implements OnInit {
  protected readonly fibel = inject(FibelService);
  protected readonly katas = inject(KataDataService);
  private readonly trainer = inject(KataTrainerService);
  private readonly title = inject(Title);

  /** Routen-Parameter */
  readonly chapterId = input.required<string>();
  /** Query-Parameter ?eintrag=… – springt zu einem Eintrag */
  readonly eintrag = input<string>();

  private readonly scroller = viewChild<ElementRef<HTMLElement>>('scroller');

  protected readonly chapter = computed(() => this.fibel.chapter(this.chapterId()));
  protected readonly index = computed(() => this.fibel.chapters().findIndex((c) => c.id === this.chapter()?.id));
  protected readonly prev = computed(() => this.fibel.chapters()[this.index() - 1]);
  protected readonly next = computed(() => this.fibel.chapters()[this.index() + 1]);
  protected readonly monthKataId = this.trainer.monthKataId;

  /** Bilder, die nicht geladen werden konnten (werden ausgeblendet) */
  protected readonly failedImages = signal<ReadonlySet<string>>(new Set());

  protected readonly anchor = fibelAnchor;
  protected readonly kataEntryId = kataEntryId;
  protected readonly KATA_OVERVIEW_ID = KATA_OVERVIEW_ID;

  constructor() {
    effect(() => {
      const c = this.chapter();
      if (c) this.title.setTitle(`Fibel ${c.number}: ${c.title} · Karate-Do`);
    });
    // Nach Kapitelwechsel bzw. Sprungziel zur richtigen Stelle scrollen
    effect(() => {
      const target = this.eintrag();
      const ready = !!this.chapter();
      this.chapterId();
      if (ready) setTimeout(() => this.scrollTo(target));
    });
  }

  ngOnInit(): void {
    void this.fibel.load();
  }

  protected exportChapter(id: string): void {
    this.fibel.download([id]);
  }

  protected jump(entryId: string): void {
    this.scrollTo(entryId);
  }

  protected imageFailed(name: string): void {
    this.failedImages.set(new Set([...this.failedImages(), name]));
  }

  protected showImage(name: string | undefined): name is string {
    return !!name && !this.failedImages().has(name);
  }

  protected kataText(id: string) {
    return this.fibel.data()?.kata[id];
  }

  private scrollTo(entryId: string | undefined): void {
    const el = entryId ? document.getElementById(fibelAnchor(entryId)) : null;
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      el.classList.add('flash');
      setTimeout(() => el.classList.remove('flash'), 1600);
    } else {
      this.scroller()?.nativeElement.scrollTo({ top: 0 });
    }
  }
}
