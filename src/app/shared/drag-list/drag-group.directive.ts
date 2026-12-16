import { Directive, ElementRef, NgZone, OnDestroy, inject, input, output } from '@angular/core';

/** Ergebnis eines Zieh-Vorgangs: aus Liste `fromList` (Position `from`) nach `toList`, eingefügt VOR Position `to` (alte Zählung) */
export interface DragTransfer {
  fromList: string;
  from: number;
  toList: string;
  to: number;
}

/**
 * Ziehen zwischen mehreren Listen derselben Gruppe (z. B. Elemente zwischen Bausteinen eines Trainingsplans).
 *  - Container: `[appDragGroup]="'gruppe'"` + `[dragListId]="…"` + `(transfer)="…"`.
 *  - Direkte Kindelemente: Attribut `data-dg-item`.
 *  - Ziehgriff im Kindelement: Klasse `item-handle` (nur dort startet das Ziehen; Scrollen bleibt normal).
 * Ziel ist die Liste unter dem Zeiger; obere/untere Hälfte eines Elements = davor/danach einfügen.
 * Markierung: Klasse `drop-before` am Ziel-Element bzw. `drop-end` an der Liste.
 */
@Directive({
  selector: '[appDragGroup]',
  standalone: true,
  host: { '[attr.data-dg]': 'appDragGroup()', '[attr.data-dg-id]': 'dragListId()' },
})
export class DragGroupDirective implements OnDestroy {
  readonly appDragGroup = input.required<string>();
  readonly dragListId = input.required<string>();
  readonly transfer = output<DragTransfer>();

  private host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private zone = inject(NgZone);

  private item?: HTMLElement;
  private handle?: HTMLElement;
  private pid = -1;
  private from = -1;
  private target: { list: HTMLElement; index: number } | null = null;
  private sx = 0;
  private sy = 0;
  private px = 0;
  private py = 0;
  private sScroll = 0;
  private scroller?: HTMLElement | null;
  private timer?: ReturnType<typeof setInterval>;

  constructor() {
    this.zone.runOutsideAngular(() => this.host.addEventListener('pointerdown', this.down));
  }

  ngOnDestroy(): void {
    this.host.removeEventListener('pointerdown', this.down);
    this.stop(false);
  }

  private itemsOf(list: HTMLElement): HTMLElement[] {
    return Array.from(list.children).filter((c) => (c as HTMLElement).hasAttribute('data-dg-item')) as HTMLElement[];
  }

  private lists(): HTMLElement[] {
    return Array.from(document.querySelectorAll<HTMLElement>(`[data-dg="${CSS.escape(this.appDragGroup())}"]`));
  }

  private down = (e: PointerEvent) => {
    if (this.item || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const h = (e.target as HTMLElement).closest?.('.item-handle') as HTMLElement | null;
    const it = h?.closest('[data-dg-item]') as HTMLElement | null;
    if (!h || !it || it.parentElement !== this.host) return;
    e.preventDefault();
    e.stopPropagation();
    this.item = it;
    this.handle = h;
    this.pid = e.pointerId;
    this.from = this.itemsOf(this.host).indexOf(it);
    this.target = { list: this.host, index: this.from };
    this.scroller = this.host.closest('.page') ?? this.host.closest('main');
    this.sx = this.px = e.clientX;
    this.sy = this.py = e.clientY;
    this.sScroll = this.scroller?.scrollTop ?? 0;
    try {
      h.setPointerCapture(e.pointerId);
    } catch {
      /* ignorieren */
    }
    it.classList.add('dragging');
    document.body.classList.add('dg-active');
    h.addEventListener('pointermove', this.move);
    h.addEventListener('pointerup', this.up);
    h.addEventListener('pointercancel', this.cancel);
    this.timer = setInterval(() => this.autoScroll(), 16);
  };

  private clearMarks(): void {
    document.querySelectorAll('.drop-before').forEach((el) => el.classList.remove('drop-before'));
    document.querySelectorAll('.drop-end').forEach((el) => el.classList.remove('drop-end'));
  }

  private place(): void {
    if (!this.item) return;
    const dy = this.py - this.sy + ((this.scroller?.scrollTop ?? 0) - this.sScroll);
    this.item.style.transform = `translate(${this.px - this.sx}px, ${dy}px)`;

    const list = this.lists().find((l) => {
      const r = l.getBoundingClientRect();
      return this.px >= r.left && this.px <= r.right && this.py >= r.top - 8 && this.py <= r.bottom + 8;
    });
    if (list) {
      const items = this.itemsOf(list);
      let index = items.length;
      for (let i = 0; i < items.length; i++) {
        if (items[i] === this.item) continue;
        const r = items[i].getBoundingClientRect();
        if (this.py < r.top + r.height / 2) {
          index = i;
          break;
        }
      }
      this.target = { list, index };
    }

    this.clearMarks();
    const t = this.target;
    if (!t) return;
    const same = t.list === this.host && (t.index === this.from || t.index === this.from + 1);
    if (same) return;
    const items = this.itemsOf(t.list);
    if (t.index < items.length) items[t.index].classList.add('drop-before');
    else t.list.classList.add('drop-end');
  }

  private move = (e: PointerEvent) => {
    if (e.pointerId !== this.pid) return;
    this.px = e.clientX;
    this.py = e.clientY;
    this.place();
  };

  private autoScroll(): void {
    const s = this.scroller;
    if (!s) return;
    const b = s.getBoundingClientRect();
    const m = 56;
    const v = this.py < b.top + m ? -(b.top + m - this.py) / 3 : this.py > b.bottom - m ? (this.py - (b.bottom - m)) / 3 : 0;
    if (v) {
      s.scrollTop += Math.max(-18, Math.min(18, v));
      this.place();
    }
  }

  private up = (e: PointerEvent) => {
    if (e.pointerId === this.pid) this.stop(true);
  };

  private cancel = (e: PointerEvent) => {
    if (e.pointerId === this.pid) this.stop(false);
  };

  private stop(commit: boolean): void {
    clearInterval(this.timer);
    const { item, handle, target, from } = this;
    handle?.removeEventListener('pointermove', this.move);
    handle?.removeEventListener('pointerup', this.up);
    handle?.removeEventListener('pointercancel', this.cancel);
    try {
      if (handle && this.pid >= 0) handle.releasePointerCapture(this.pid);
    } catch {
      /* ignorieren */
    }
    item?.classList.remove('dragging');
    if (item) item.style.transform = '';
    this.clearMarks();
    document.body.classList.remove('dg-active');
    this.item = this.handle = undefined;
    this.pid = -1;
    this.target = null;
    if (!commit || !item || !target) return;
    const toList = target.list.getAttribute('data-dg-id') ?? '';
    const fromList = this.dragListId();
    if (toList === fromList && (target.index === from || target.index === from + 1)) return;
    this.zone.run(() => this.transfer.emit({ fromList, from, toList, to: target.index }));
  }
}
