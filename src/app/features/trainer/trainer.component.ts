import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  HostListener,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FIBEL_KATA_CHAPTER, kataEntryId } from '../../core/models/fibel.model';
import { Kata } from '../../core/models/kata.model';
import { KataDataService } from '../../core/services/kata-data.service';
import { KataTrainerService } from '../../core/services/kata-trainer.service';
import { EmbusenIconComponent } from '../../shared/embusen-icon/embusen-icon.component';

/** left = Karte nach links wischen, right = nach rechts, pop = Button / Auswahl */
type Direction = 'left' | 'right' | 'pop';

const OUT_MS = 300;
const IN_MS = 500;
const SWIPE_MIN_PX = 50;

@Component({
  selector: 'app-trainer',
  standalone: true,
  imports: [EmbusenIconComponent, RouterLink],
  templateUrl: './trainer.component.html',
  styleUrl: './trainer.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TrainerComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly data = inject(KataDataService);
  protected readonly trainer = inject(KataTrainerService);

  protected readonly kata = this.trainer.current;
  protected readonly flipped = signal(false);
  protected readonly anim = signal('');
  protected readonly isMonthKata = computed(() => {
    const k = this.kata();
    return !!k && k.id === this.trainer.monthKataId();
  });

  protected readonly FIBEL_KATA_CHAPTER = FIBEL_KATA_CHAPTER;
  protected readonly kataEntryId = kataEntryId;

  private busy = false;
  private timers: ReturnType<typeof setTimeout>[] = [];
  private touchStart: { x: number; y: number } | null = null;
  /** läuft gerade eine Zoom-Geste mit zwei Fingern? */
  private pinching = false;

  constructor() {
    this.destroyRef.onDestroy(() => this.timers.forEach(clearTimeout));
  }

  ngOnInit(): void {
    // ?kata=<id> (z. B. aus "Kata des Monats") zeigt gezielt eine Kata
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const requested = this.data.byId(params.get('kata'));
      if (requested) {
        this.show(requested, 'pop', true);
        void this.router.navigate([], { relativeTo: this.route, queryParams: {}, replaceUrl: true });
      } else if (!this.kata()) {
        this.later(() => this.next('pop'), 400);
      }
    });
  }

  protected next(direction: Direction = 'pop'): void {
    const k = this.trainer.drawNext();
    if (k) this.show(k, direction);
  }

  protected onSelect(event: Event): void {
    const k = this.data.byId((event.target as HTMLSelectElement).value);
    if (k) this.show(k, 'pop', true);
  }

  protected toggleFlip(): void {
    if (this.kata()) this.flipped.update((f) => !f);
  }

  protected onCardKey(event: KeyboardEvent): void {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      this.toggleFlip();
    }
  }

  protected onTouchStart(e: TouchEvent): void {
    // Zweiter Finger = Zoom-Geste: Wischen abbrechen, bis alle Finger wieder oben sind
    if (e.touches.length > 1) {
      this.touchStart = null;
      this.pinching = true;
      return;
    }
    const t = e.changedTouches[0];
    this.touchStart = t ? { x: t.clientX, y: t.clientY } : null;
  }

  protected onTouchEnd(e: TouchEvent): void {
    if (this.pinching) {
      if (e.touches.length === 0) this.pinching = false;
      this.touchStart = null;
      return;
    }
    const t = e.changedTouches[0];
    const start = this.touchStart;
    this.touchStart = null;
    if (!t || !start) return;
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    // Nur eindeutig horizontale Wischgesten werten (kein Auslösen beim Scrollen)
    if (Math.abs(dx) < SWIPE_MIN_PX || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    this.next(dx < 0 ? 'left' : 'right');
  }

  /** Pfeiltasten am PC / Tablet mit Tastatur */
  @HostListener('document:keydown', ['$event'])
  protected onKey(e: KeyboardEvent): void {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'SELECT' || tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (e.key === 'ArrowRight') this.next('left');
    if (e.key === 'ArrowLeft') this.next('right');
  }

  private show(kata: Kata, direction: Direction, force = false): void {
    if (this.busy && !force) return;
    this.timers.forEach(clearTimeout);
    this.timers = [];
    this.busy = true;

    if (!this.kata()) {
      // Erster Aufruf: nur einblenden
      this.trainer.setCurrent(kata);
      this.anim.set('pop-in');
      this.later(() => (this.busy = false), IN_MS);
      return;
    }

    this.anim.set(direction === 'left' ? 'out-left' : direction === 'right' ? 'out-right' : 'out-pop');
    this.later(() => {
      this.flipped.set(false);
      this.trainer.setCurrent(kata);
      this.anim.set(direction === 'left' ? 'in-right' : direction === 'right' ? 'in-left' : 'pop-in');
      this.later(() => (this.busy = false), IN_MS);
    }, OUT_MS);
  }

  private later(fn: () => void, ms: number): void {
    this.timers.push(setTimeout(fn, ms));
  }
}
