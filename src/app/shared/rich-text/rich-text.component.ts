import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { parseRichText } from '../../core/utils/rich-text.utils';

/** Stellt das Textformat der Trainingspläne dar (**fett**, Listen, Unterpunkte) – per Template, ohne innerHTML */
@Component({
  selector: 'app-rich-text',
  standalone: true,
  imports: [NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-template #inl let-parts>
      @for (s of parts; track $index) {
        @if (s.bold) {
          <strong>{{ s.text }}</strong>
        } @else {
          {{ s.text }}
        }
      }
    </ng-template>
    <!-- Vorlage und Variable bewusst verschieden benannt: sonst zeigt die Unterpunkt-Vorlage auf die Liste statt auf sich selbst -->
    <ng-template #listTpl let-list>
      <ul>
        @for (it of list; track $index) {
          <li>
            <ng-container *ngTemplateOutlet="inl; context: { $implicit: it.inlines }" />
            @if (it.children.length) {
              <ng-container *ngTemplateOutlet="listTpl; context: { $implicit: it.children }" />
            }
          </li>
        }
      </ul>
    </ng-template>
    @for (b of blocks(); track $index) {
      @if (b.kind === 'p') {
        <p><ng-container *ngTemplateOutlet="inl; context: { $implicit: b.inlines }" /></p>
      } @else {
        <ng-container *ngTemplateOutlet="listTpl; context: { $implicit: b.items }" />
      }
    }
  `,
  styles: `
    :host { display: block; line-height: 1.55; overflow-wrap: anywhere; }
    p { margin: 0 0 0.5rem; }
    p:last-child { margin-bottom: 0; }
    ul { margin: 0 0 0.5rem; padding-left: 1.2rem; }
    ul ul { margin: 0.15rem 0 0.2rem; }
    li { margin: 0.1rem 0; }
    li::marker { color: var(--accent-text); }
    strong { color: var(--text-strong, var(--text)); }
  `,
})
export class RichTextComponent {
  readonly text = input<string | undefined>('');
  protected readonly blocks = computed(() => parseRichText(this.text()));
}
