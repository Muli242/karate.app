import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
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
import { toSignal } from '@angular/core/rxjs-interop';
import { Title } from '@angular/platform-browser';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter } from 'rxjs';
import { KATA_OVERVIEW_ID, fibelAnchor, kataEntryId } from '../../../core/models/fibel.model';
import { FibelService } from '../../../core/services/fibel.service';
import { KataDataService } from '../../../core/services/kata-data.service';
import { KataTrainerService } from '../../../core/services/kata-trainer.service';
import { EmbusenIconComponent } from '../../../shared/embusen-icon/embusen-icon.component';
import { IconComponent } from '../../../shared/icon/icon.component';
import { ImageViewerService } from '../../../shared/image-viewer/image-viewer.service';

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
  private readonly viewer = inject(ImageViewerService);
  /** jede abgeschlossene Navigation – auch ein erneuter Sprung zum selben Eintrag soll wieder scrollen */
  private readonly navEnd = toSignal(inject(Router).events.pipe(filter((e) => e instanceof NavigationEnd)));
  /** laufendes Nachjustieren nach einem Sprung beenden */
  private stopPin: (() => void) | null = null;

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
      this.navEnd();
      if (ready) setTimeout(() => this.scrollTo(target, false));
    });
    inject(DestroyRef).onDestroy(() => this.stopPin?.());
  }

  ngOnInit(): void {
    void this.fibel.load();
  }

  protected exportChapter(id: string): void {
    this.fibel.download([id]);
  }

  protected jump(entryId: string): void {
    this.scrollTo(entryId, true);
  }

  protected viewImage(src: string, alt: string): void {
    this.viewer.open(src, alt);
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

  /**
   * Zum Eintrag springen. Bilder oberhalb des Ziels laden oft erst danach und schieben den Inhalt nach unten –
   * deshalb wird bis zu 3 s lang nachjustiert, solange sich die Höhe ändert und niemand selbst scrollt.
   */
  private scrollTo(entryId: string | undefined, smooth: boolean, attempt = 0): void {
    this.stopPin?.();
    const el = entryId ? document.getElementById(fibelAnchor(entryId)) : null;
    if (!el) {
      // Kata-Kapitel: Einträge erscheinen erst, wenn Fibel- und Kata-Daten geladen sind
      if (entryId && attempt < 30) {
        setTimeout(() => this.scrollTo(entryId, smooth, attempt + 1), 100);
        return;
      }
      this.scroller()?.nativeElement.scrollTo({ top: 0 });
      return;
    }
    el.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' });
    el.classList.add('flash');
    setTimeout(() => el.classList.remove('flash'), 1600);
    this.pin(el, smooth);
  }

  private pin(el: HTMLElement, smooth: boolean): void {
    // .page ist der Scroll-Container (feste Höhe) – beobachtet werden deshalb seine Kinder und geladene Bilder
    const page = this.scroller()?.nativeElement;
    if (!page) return;
    let active = !smooth;
    const realign = () => active && el.scrollIntoView({ behavior: 'auto', block: 'start' });
    const ro = new ResizeObserver(realign);
    for (const child of Array.from(page.children)) ro.observe(child);
    page.addEventListener('load', realign, true);
    const stop = () => {
      ro.disconnect();
      page.removeEventListener('load', realign, true);
      clearTimeout(timer);
      for (const ev of USER_SCROLL) window.removeEventListener(ev, stop, true);
      if (this.stopPin === stop) this.stopPin = null;
    };
    // Ein sanfter Sprung läuft noch – erst danach nachjustieren
    if (smooth) setTimeout(() => ((active = true), realign()), 600);
    const timer = setTimeout(stop, 3000);
    for (const ev of USER_SCROLL) window.addEventListener(ev, stop, { capture: true, passive: true });
    this.stopPin = stop;
  }
}

/** Eigene Eingaben beenden das Nachjustieren sofort */
const USER_SCROLL = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const;
