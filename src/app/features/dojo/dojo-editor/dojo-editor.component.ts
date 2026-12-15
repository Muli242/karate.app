import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { DOJO_BLOCK_ICON, DOJO_BLOCK_LABEL, DojoBlock, DojoBlockType, DojoLink, DojoPlan } from '../../../core/models/dojo-plan.model';
import { DojoPlanStoreService } from '../../../core/services/dojo-plan-store.service';
import { FibelService } from '../../../core/services/fibel.service';
import { KataDataService } from '../../../core/services/kata-data.service';
import { PlanStoreService } from '../../../core/services/plan-store.service';
import {
  emptyDojoPlan,
  formatMinutes,
  newBlock,
  newBlockId,
  planKeyOfDojo,
  sectionNumbers,
  totalMinutes,
  validateDojoPlan,
} from '../../../core/utils/dojo-plan.utils';
import { prefixLine, wrapBold } from '../../../core/utils/rich-text.utils';
import { DragListDirective, DragReorder, moveItem } from '../../../shared/drag-list/drag-list.directive';
import { KebabComponent, KebabItem, fromKebab } from '../../../shared/kebab/kebab.component';

type TextField = 'content' | 'title' | 'durationText' | 'tag';
type LevelField = 'title' | 'description' | 'tag';
type Fmt = 'bold' | 'list' | 'sub';

/**
 * Editor für Trainingspläne (Dojo). Ansicht und Bearbeitung sind getrennt (Entscheidung 15.12.2026).
 * Jede Änderung landet sofort als Entwurf im Speicher; „Speichern“ übernimmt den Plan, „Abbrechen“ verwirft den Entwurf.
 */
@Component({
  selector: 'app-dojo-editor',
  standalone: true,
  imports: [RouterLink, DragListDirective, KebabComponent],
  templateUrl: './dojo-editor.component.html',
  styleUrl: './dojo-editor.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'route-host' },
})
export class DojoEditorComponent implements OnInit {
  private readonly store = inject(DojoPlanStoreService);
  private readonly router = inject(Router);
  protected readonly fibel = inject(FibelService);
  protected readonly katas = inject(KataDataService);
  protected readonly forms = inject(PlanStoreService);

  /** Routen-Parameter; fehlt bei „Neuer Trainingsplan“ */
  readonly key = input<string>();

  protected readonly plan = signal<DojoPlan>(emptyDojoPlan());
  /** eingeklappte Bausteine im Editor (nur für diese Sitzung) */
  protected readonly folded = signal<ReadonlySet<string>>(new Set());
  protected readonly errors = signal<string[]>([]);
  protected readonly draftFound = signal<{ plan: DojoPlan } | null>(null);
  protected readonly notFound = signal(false);
  protected readonly dirty = signal(false);
  /** planId wird beim neuen Plan aus dem Titel abgeleitet, bis sie von Hand geändert wird */
  private idTouched = false;
  private saved = false;

  protected readonly label = DOJO_BLOCK_LABEL;
  protected readonly icon = DOJO_BLOCK_ICON;
  protected readonly types: readonly DojoBlockType[] = ['section', 'infobox', 'highlight', 'note'];
  protected readonly total = computed(() => totalMinutes(this.plan()));
  protected readonly numbers = computed(() => sectionNumbers(this.plan()));
  protected readonly formatMinutes = formatMinutes;
  protected readonly isNew = computed(() => !this.key());

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      // Verlassen ohne Speichern: Entwurf bleibt erhalten und wird beim nächsten Öffnen angeboten
      if (!this.saved && this.dirty()) this.store.writeDraft(this.draftKey(), this.plan());
    });
  }

  ngOnInit(): void {
    void this.fibel.load();
    const key = this.key();
    if (key) {
      const e = this.store.get(key);
      if (!e) {
        this.notFound.set(true);
        return;
      }
      this.plan.set(structuredClone(e.plan));
      this.idTouched = true;
      this.folded.set(new Set(e.plan.blocks.map((b) => b.id)));
    } else {
      const p = emptyDojoPlan();
      p.blocks = [newBlock('section')];
      this.plan.set(p);
    }
    const draft = this.store.readDraft(this.draftKey());
    if (draft && JSON.stringify(draft) !== JSON.stringify(this.plan())) this.draftFound.set({ plan: draft });
  }

  private draftKey(): string {
    return this.key() ?? 'neu';
  }

  // ---------- Entwurf ----------

  protected restoreDraft(): void {
    const d = this.draftFound();
    if (!d) return;
    this.plan.set(d.plan);
    this.draftFound.set(null);
    this.dirty.set(true);
  }

  protected discardDraft(): void {
    this.store.clearDraft(this.draftKey());
    this.draftFound.set(null);
  }

  private update(fn: (p: DojoPlan) => DojoPlan): void {
    const next = fn(this.plan());
    this.plan.set(next);
    this.dirty.set(true);
    this.errors.set([]);
    this.store.writeDraft(this.draftKey(), next);
  }

  // ---------- Kopf ----------

  protected setHead(field: 'title' | 'subtitle' | 'date' | 'planId', e: Event): void {
    const value = (e.target as HTMLInputElement).value;
    this.update((p) => {
      const next = { ...p, [field]: value };
      if (field === 'planId') this.idTouched = true;
      if (field === 'title' && !this.idTouched) next.planId = planKeyOfDojo({ planId: '', title: value });
      return next;
    });
  }

  protected setFlag(field: 'showTotal' | 'numbering', e: Event): void {
    const value = (e.target as HTMLInputElement).checked;
    this.update((p) => ({ ...p, [field]: value }));
  }

  // ---------- Bausteine ----------

  protected add(type: DojoBlockType): void {
    const b = newBlock(type);
    this.update((p) => ({ ...p, blocks: [...p.blocks, b] }));
    setTimeout(() => document.getElementById(`blk-${b.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
  }

  protected reorder(r: DragReorder): void {
    this.update((p) => ({ ...p, blocks: moveItem(p.blocks, r.from, r.to) }));
  }

  protected isFolded(b: DojoBlock): boolean {
    return this.folded().has(b.id);
  }

  protected toggleFold(b: DojoBlock, e?: Event): void {
    if (e && (fromKebab(e) || (e.target as HTMLElement).closest('.drag-handle'))) return;
    const n = new Set(this.folded());
    if (n.has(b.id)) n.delete(b.id);
    else n.add(b.id);
    this.folded.set(n);
  }

  protected foldAll(fold: boolean): void {
    this.folded.set(fold ? new Set(this.plan().blocks.map((b) => b.id)) : new Set());
  }

  protected blockMenu(b: DojoBlock, i: number): KebabItem[] {
    const n = this.plan().blocks.length;
    const items: KebabItem[] = [];
    if (i > 0) items.push({ label: 'Nach oben', run: () => this.reorder({ from: i, to: i - 1 }) });
    if (i < n - 1) items.push({ label: 'Nach unten', run: () => this.reorder({ from: i, to: i + 1 }) });
    items.push({
      label: 'Duplizieren',
      run: () =>
        this.update((p) => {
          const copy = { ...structuredClone(b), id: newBlockId(b.type.slice(0, 3)) };
          const blocks = [...p.blocks];
          blocks.splice(i + 1, 0, copy);
          return { ...p, blocks };
        }),
    });
    items.push({
      label: 'Löschen',
      danger: true,
      run: () => {
        if (confirm(`${this.label[b.type]} „${b.title || 'ohne Titel'}“ löschen?`)) this.update((p) => ({ ...p, blocks: p.blocks.filter((x) => x.id !== b.id) }));
      },
    });
    return items;
  }

  private patch(id: string, fn: (b: DojoBlock) => DojoBlock): void {
    this.update((p) => ({ ...p, blocks: p.blocks.map((b) => (b.id === id ? fn(b) : b)) }));
  }

  protected setText(id: string, field: TextField, e: Event): void {
    const v = (e.target as HTMLInputElement | HTMLTextAreaElement).value;
    this.patch(id, (b) => ({ ...b, [field]: v }) as DojoBlock);
  }

  protected setMinutes(id: string, e: Event): void {
    const raw = (e.target as HTMLInputElement).value.replace(',', '.');
    const n = raw === '' ? undefined : Number(raw);
    this.patch(id, (b) => (b.type === 'section' ? { ...b, minutes: n !== undefined && Number.isFinite(n) && n >= 0 ? n : undefined } : b));
  }

  // ---------- Level-Blöcke ----------

  protected addLevel(id: string): void {
    this.patch(id, (b) => (b.type === 'section' ? { ...b, levels: [...(b.levels ?? []), { title: '', description: '', tag: '' }] } : b));
  }

  protected removeLevel(id: string, i: number): void {
    this.patch(id, (b) => (b.type === 'section' ? { ...b, levels: (b.levels ?? []).filter((_, k) => k !== i) } : b));
  }

  protected moveLevel(id: string, i: number, d: -1 | 1): void {
    this.patch(id, (b) => (b.type === 'section' ? { ...b, levels: moveItem(b.levels ?? [], i, i + d) } : b));
  }

  protected setLevel(id: string, i: number, field: LevelField, e: Event): void {
    const v = (e.target as HTMLInputElement | HTMLTextAreaElement).value;
    this.patch(id, (b) =>
      b.type === 'section' ? { ...b, levels: (b.levels ?? []).map((l, k) => (k === i ? { ...l, [field]: v } : l)) } : b,
    );
  }

  // ---------- Verweise ----------

  protected addLink(id: string): void {
    this.patch(id, (b) => ({ ...b, links: [...(b.links ?? []), { kind: 'fibel', ref: '' }] }));
  }

  protected removeLink(id: string, i: number): void {
    this.patch(id, (b) => ({ ...b, links: (b.links ?? []).filter((_, k) => k !== i) }));
  }

  protected setLink(id: string, i: number, field: 'kind' | 'ref', e: Event): void {
    const v = (e.target as HTMLSelectElement).value;
    this.patch(id, (b) => ({
      ...b,
      links: (b.links ?? []).map((l, k) => (k !== i ? l : field === 'kind' ? { kind: v as DojoLink['kind'], ref: '' } : { ...l, ref: v })),
    }));
  }

  // ---------- Anweisungsboxen ----------

  protected addInstr(id: string): void {
    this.patch(id, (b) => (b.type === 'section' ? { ...b, instructions: [...(b.instructions ?? []), { title: '', content: '' }] } : b));
  }

  protected removeInstr(id: string, i: number): void {
    this.patch(id, (b) => (b.type === 'section' ? { ...b, instructions: (b.instructions ?? []).filter((_, k) => k !== i) } : b));
  }

  protected moveInstr(id: string, i: number, d: -1 | 1): void {
    this.patch(id, (b) => (b.type === 'section' ? { ...b, instructions: moveItem(b.instructions ?? [], i, i + d) } : b));
  }

  protected setInstr(id: string, i: number, field: 'title' | 'content', e: Event): void {
    this.setInstrValue(id, i, field, (e.target as HTMLInputElement | HTMLTextAreaElement).value);
  }

  private setInstrValue(id: string, i: number, field: 'title' | 'content', v: string): void {
    this.patch(id, (b) =>
      b.type === 'section' ? { ...b, instructions: (b.instructions ?? []).map((x, k) => (k === i ? { ...x, [field]: v } : x)) } : b,
    );
  }

  protected fmtInstr(ta: HTMLTextAreaElement, kind: Fmt, id: string, i: number): void {
    const { text, from, to } = this.applyFmt(ta, kind);
    this.setInstrValue(id, i, 'content', text);
    setTimeout(() => {
      ta.focus();
      ta.setSelectionRange(from, to);
    });
  }

  // ---------- Textformat: **fett**, Liste, Unterpunkt (immer am Zeilenanfang) ----------

  /** Formatierung auf das Textfeld anwenden; liefert neuen Text und Auswahl */
  private applyFmt(ta: HTMLTextAreaElement, kind: Fmt): { text: string; from: number; to: number } {
    const { value, selectionStart: s, selectionEnd: t } = ta;
    let text: string;
    let from: number;
    let to: number;
    if (kind === 'bold') {
      ({ text, from, to } = wrapBold(value, s, t));
    } else {
      const r = prefixLine(value, s, kind === 'list' ? '- ' : '  - ');
      text = r.text;
      from = to = r.cursor;
    }
    ta.value = text;
    return { text, from, to };
  }

  protected fmt(ta: HTMLTextAreaElement, kind: Fmt, id: string, field: 'content' | 'description', level = -1): void {
    const { text, from, to } = this.applyFmt(ta, kind);
    if (level >= 0) {
      this.patch(id, (b) => (b.type === 'section' ? { ...b, levels: (b.levels ?? []).map((l, k) => (k === level ? { ...l, description: text } : l)) } : b));
    } else {
      this.patch(id, (b) => ({ ...b, [field]: text }) as DojoBlock);
    }
    setTimeout(() => {
      ta.focus();
      ta.setSelectionRange(from, to);
    });
  }

  // ---------- Speichern / Abbrechen ----------

  protected save(): void {
    const p = this.plan();
    const errors = validateDojoPlan(p);
    const key = planKeyOfDojo(p);
    const existing = this.store.get(key);
    if (existing && key !== this.key()) errors.push(`Die Kennung „${key}“ gehört schon zu „${existing.plan.title}“ – bitte eine andere wählen.`);
    if (errors.length) {
      this.errors.set(errors);
      setTimeout(() => document.querySelector('.errors')?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
      return;
    }
    const saved = this.store.save(p, this.key() ?? null);
    this.store.clearDraft(this.draftKey());
    this.saved = true;
    void this.router.navigate(['/trainingsplaene', saved]);
  }

  protected cancel(): void {
    if (this.dirty() && !confirm('Änderungen verwerfen?')) return;
    this.store.clearDraft(this.draftKey());
    this.saved = true;
    const key = this.key();
    void this.router.navigate(key && !this.notFound() ? ['/trainingsplaene', key] : ['/trainingsplaene']);
  }
}
