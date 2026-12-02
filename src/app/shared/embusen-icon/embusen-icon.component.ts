import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { EMBUSEN, EmbusenType } from '../../core/models/kata.model';

type Line = readonly [number, number, number, number];

/** Linien und Startpunkt je Embusen-Form (aus der alten kata.js übernommen, jetzt ohne innerHTML). */
const SHAPES: Record<EmbusenType, { lines: readonly Line[]; dot: readonly [number, number] }> = {
  ichi: { lines: [[10, 50, 90, 50]], dot: [50, 50] },
  tei: { lines: [[20, 30, 80, 30], [50, 30, 50, 80]], dot: [50, 80] },
  ju: { lines: [[20, 50, 80, 50], [50, 20, 50, 80]], dot: [50, 50] },
  ko: { lines: [[20, 20, 80, 20], [50, 20, 50, 80], [20, 80, 80, 80]], dot: [50, 80] },
  tsuchi: { lines: [[20, 80, 80, 80], [50, 20, 50, 80], [30, 50, 70, 50]], dot: [50, 80] },
};

@Component({
  selector: 'app-embusen-icon',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg viewBox="0 0 100 100" role="img" [attr.aria-label]="'Embusen: ' + label()">
      <title>{{ label() }}</title>
      @for (l of shape().lines; track $index) {
        <line [attr.x1]="l[0]" [attr.y1]="l[1]" [attr.x2]="l[2]" [attr.y2]="l[3]" />
      }
      <circle [attr.cx]="shape().dot[0]" [attr.cy]="shape().dot[1]" r="6" />
    </svg>
  `,
  styles: `
    :host { display: inline-flex; width: 2.25rem; height: 2.25rem; }
    svg { width: 100%; height: 100%; }
    line { stroke: currentColor; stroke-width: 6; stroke-linecap: round; }
    circle { fill: var(--accent); }
  `,
})
export class EmbusenIconComponent {
  readonly type = input.required<EmbusenType>();
  protected readonly shape = computed(() => SHAPES[this.type()] ?? SHAPES.ichi);
  protected readonly label = computed(() => {
    const e = EMBUSEN[this.type()];
    return e ? `${e.kanji} ${e.label}` : this.type();
  });
}
