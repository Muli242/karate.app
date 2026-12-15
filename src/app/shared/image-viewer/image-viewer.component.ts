import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  HostListener,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { BackNavigationService } from '../../core/native/back-navigation.service';
import { ImageViewerService } from './image-viewer.service';

const MIN = 1;
const MAX = 6;

/**
 * Vollbild-Bildbetrachter für die Fibel:
 * zwei Finger zoomen, ein Finger verschiebt (wenn vergrößert), Doppeltipp 1× ↔ 2,5×, Mausrad am PC.
 * Schließen: ✕, Tipp auf den Hintergrund (bei 1×), Esc oder Android-Zurück.
 */
@Component({
  selector: 'app-image-viewer',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (viewer.current(); as img) {
      <div class="iv" role="dialog" aria-modal="true" [attr.aria-label]="img.alt || 'Bild'">
        <div class="iv-stage" #stage (pointerdown)="down($event)" (pointermove)="move($event)" (pointerup)="up($event)"
          (pointercancel)="up($event)" (wheel)="wheel($event)">
          <img class="iv-img" [src]="img.src" [alt]="img.alt" draggable="false" [style.transform]="transform()">
        </div>
        <div class="iv-bar">
          <span class="iv-caption">{{ img.alt }}</span>
          <button type="button" class="iv-btn" (click)="toggleZoom()" [attr.aria-label]="scale() > 1 ? 'Originalgröße' : 'Vergrößern'"
            [title]="scale() > 1 ? 'Originalgröße' : 'Vergrößern'">{{ scale() > 1 ? '1:1' : '＋' }}</button>
          <button type="button" class="iv-btn" (click)="viewer.close()" aria-label="Schließen" title="Schließen">✕</button>
        </div>
        @if (hint()) {
          <p class="iv-hint">Mit zwei Fingern zoomen · Doppeltipp vergrößert</p>
        }
      </div>
    }
  `,
  styles: `
    .iv { position: fixed; inset: 0; z-index: 200; background: rgb(0 0 0 / 0.92); display: flex; flex-direction: column;
      animation: iv-in 0.15s ease; }
    @keyframes iv-in { from { opacity: 0; } }
    .iv-stage { flex: 1; min-height: 0; overflow: hidden; display: grid; place-items: center; touch-action: none;
      cursor: zoom-in; user-select: none; -webkit-user-select: none; }
    .iv-img { max-width: 100%; max-height: 100%; object-fit: contain; background: #fff; transform-origin: 0 0;
      will-change: transform; pointer-events: none; }
    .iv-bar { display: flex; align-items: center; gap: 0.5rem;
      padding: 0.5rem 0.75rem calc(0.5rem + env(safe-area-inset-bottom)); background: rgb(0 0 0 / 0.6); color: #f1f5f9; }
    .iv-caption { flex: 1; min-width: 0; font-size: 0.9rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .iv-btn { flex: none; width: 44px; height: 44px; border-radius: 50%; border: 1px solid rgb(255 255 255 / 0.25);
      background: rgb(255 255 255 / 0.1); color: #fff; font: inherit; font-size: 1.05rem; cursor: pointer; }
    .iv-hint { position: absolute; left: 50%; top: calc(1rem + env(safe-area-inset-top)); transform: translateX(-50%); margin: 0;
      padding: 0.4rem 0.9rem; border-radius: 999px; background: rgb(0 0 0 / 0.65); color: #e2e8f0; font-size: 0.85rem;
      pointer-events: none; white-space: nowrap; }
  `,
})
export class ImageViewerComponent {
  protected readonly viewer = inject(ImageViewerService);
  private readonly back = inject(BackNavigationService);
  private readonly stage = viewChild<ElementRef<HTMLElement>>('stage');

  /** Zoom und Verschiebung relativ zur Ausgangslage des Bildes */
  protected readonly scale = signal(1);
  private readonly tx = signal(0);
  private readonly ty = signal(0);
  protected readonly transform = computed(() => `translate(${this.tx()}px, ${this.ty()}px) scale(${this.scale()})`);
  protected readonly hint = signal(false);

  private readonly pointers = new Map<number, { x: number; y: number }>();
  private pinchStart: { dist: number; scale: number; cx: number; cy: number; tx: number; ty: number } | null = null;
  private panStart: { x: number; y: number; tx: number; ty: number } | null = null;
  private lastTap = 0;
  private moved = false;

  constructor() {
    let unregister: (() => void) | null = null;
    let hintTimer: ReturnType<typeof setTimeout> | undefined;
    effect(
      () => {
        const open = !!this.viewer.current();
        this.reset();
        unregister?.();
        unregister = open ? this.back.register(() => (this.viewer.current() ? (this.viewer.close(), true) : false)) : null;
        clearTimeout(hintTimer);
        this.hint.set(open);
        if (open) hintTimer = setTimeout(() => this.hint.set(false), 2500);
      },
      { allowSignalWrites: true },
    );
    inject(DestroyRef).onDestroy(() => unregister?.());
  }

  @HostListener('document:keydown.escape')
  protected esc(): void {
    this.viewer.close();
  }

  protected toggleZoom(): void {
    if (this.scale() > 1) this.resetView();
    else this.zoomAt(2.5, ...this.center());
  }

  protected down(e: PointerEvent): void {
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    this.moved = false;
    if (this.pointers.size === 2) {
      const [a, b] = [...this.pointers.values()];
      this.pinchStart = {
        dist: Math.hypot(a.x - b.x, a.y - b.y) || 1,
        scale: this.scale(),
        cx: (a.x + b.x) / 2,
        cy: (a.y + b.y) / 2,
        tx: this.tx(),
        ty: this.ty(),
      };
      this.panStart = null;
    } else if (this.pointers.size === 1) {
      this.panStart = { x: e.clientX, y: e.clientY, tx: this.tx(), ty: this.ty() };
    }
  }

  protected move(e: PointerEvent): void {
    if (!this.pointers.has(e.pointerId)) return;
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.pinchStart && this.pointers.size >= 2) {
      const [a, b] = [...this.pointers.values()];
      const p = this.pinchStart;
      const s = clamp((Math.hypot(a.x - b.x, a.y - b.y) / p.dist) * p.scale, MIN, MAX);
      const cx = (a.x + b.x) / 2;
      const cy = (a.y + b.y) / 2;
      // Punkt unter der Fingermitte bleibt unter den Fingern
      const o = this.origin();
      const k = s / p.scale;
      this.scale.set(s);
      this.tx.set(cx - o.x - (p.cx - o.x - p.tx) * k);
      this.ty.set(cy - o.y - (p.cy - o.y - p.ty) * k);
      this.moved = true;
    } else if (this.panStart && this.scale() > 1) {
      const dx = e.clientX - this.panStart.x;
      const dy = e.clientY - this.panStart.y;
      if (Math.abs(dx) + Math.abs(dy) > 4) this.moved = true;
      this.tx.set(this.panStart.tx + dx);
      this.ty.set(this.panStart.ty + dy);
    } else if (this.panStart) {
      if (Math.abs(e.clientX - this.panStart.x) + Math.abs(e.clientY - this.panStart.y) > 8) this.moved = true;
    }
  }

  protected up(e: PointerEvent): void {
    const wasSingle = this.pointers.size === 1 && !this.pinchStart;
    this.pointers.delete(e.pointerId);
    if (this.pointers.size < 2) this.pinchStart = null;
    if (this.pointers.size === 1) {
      const [p] = [...this.pointers.values()];
      this.panStart = { x: p.x, y: p.y, tx: this.tx(), ty: this.ty() };
    }
    if (this.pointers.size === 0 && this.scale() <= 1.02) this.resetView();
    if (!wasSingle || this.moved || e.type === 'pointercancel') return;
    // Tippen: Doppeltipp zoomt, einfacher Tipp auf den Rand (bei 1×) schließt
    const now = Date.now();
    if (now - this.lastTap < 300) {
      this.lastTap = 0;
      if (this.scale() > 1) this.resetView();
      else this.zoomAt(2.5, e.clientX, e.clientY);
      return;
    }
    this.lastTap = now;
    const onImage = this.isOnImage(e.clientX, e.clientY);
    if (!onImage && this.scale() === 1) {
      setTimeout(() => {
        if (this.lastTap === now) this.viewer.close();
      }, 300);
    }
  }

  protected wheel(e: WheelEvent): void {
    e.preventDefault();
    this.zoomAt(clamp(this.scale() * (e.deltaY < 0 ? 1.2 : 1 / 1.2), MIN, MAX), e.clientX, e.clientY);
    if (this.scale() <= 1.02) this.resetView();
  }

  private zoomAt(s: number, x: number, y: number): void {
    const o = this.origin();
    const k = s / this.scale();
    this.tx.set(x - o.x - (x - o.x - this.tx()) * k);
    this.ty.set(y - o.y - (y - o.y - this.ty()) * k);
    this.scale.set(s);
  }

  /** Bildschirmposition der linken oberen Bildecke ohne Transformation */
  private origin(): { x: number; y: number } {
    const img = this.stage()?.nativeElement.querySelector('img');
    if (!img) return { x: 0, y: 0 };
    const r = img.getBoundingClientRect();
    return { x: r.left - this.tx(), y: r.top - this.ty() };
  }

  private center(): [number, number] {
    const r = this.stage()?.nativeElement.getBoundingClientRect();
    return r ? [r.left + r.width / 2, r.top + r.height / 2] : [0, 0];
  }

  private isOnImage(x: number, y: number): boolean {
    const r = this.stage()?.nativeElement.querySelector('img')?.getBoundingClientRect();
    return !!r && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
  }

  private resetView(): void {
    this.scale.set(1);
    this.tx.set(0);
    this.ty.set(0);
  }

  private reset(): void {
    this.resetView();
    this.pointers.clear();
    this.pinchStart = null;
    this.panStart = null;
  }
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}
