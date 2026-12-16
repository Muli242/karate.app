import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import {
  DOJO_BLOCK_ICON,
  DOJO_BLOCK_LABEL,
  DOJO_ITEM_ICON,
  DOJO_ITEM_LABEL,
  DojoBlock,
  DojoBlockType,
  DojoItem,
  DojoItemKind,
  DojoLink,
  DojoPlan,
  DojoTableItem,
} from '../../../core/models/dojo-plan.model';
import { DojoPlanStoreService } from '../../../core/services/dojo-plan-store.service';
import { FibelService } from '../../../core/services/fibel.service';
import { KataDataService } from '../../../core/services/kata-data.service';
import { PlanStoreService } from '../../../core/services/plan-store.service';
import {
  copyItem,
  emptyDojoPlan,
  formatMinutes,
  newBlock,
  newItem,
  newBlockId,
  planKeyOfDojo,
  sectionNumbers,
  totalMinutes,
  transferItem,
  validateDojoPlan,
} from '../../../core/utils/dojo-plan.utils';
import { prefixLine, wrapBold } from '../../../core/utils/rich-text.utils';
import { DragGroupDirective, DragTransfer } from '../../../shared/drag-list/drag-group.directive';
import { DragListDirective, DragReorder, moveItem } from '../../../shared/drag-list/drag-list.directive';
import { KebabComponent, KebabItem, fromKebab } from '../../../shared/kebab/kebab.component';

type TextField = 'title' | 'durationText';
/** Textfelder der Elemente (je nach Art vorhanden) */
type ItemField = 'text' | 'title' | 'tag' | 'icon';
type Fmt = 'bold' | 'list' | 'sub';

/**
 * Editor für Trainingspläne (Dojo). Ansicht und Bearbeitung sind getrennt (Entscheidung 15.12.2026).
 * Jede Änderung landet sofort als Entwurf im Speicher; „Speichern“ übernimmt den Plan, „Abbrechen“ verwirft den Entwurf.
 */
@Component({
  selector: 'app-dojo-editor',
  standalone: true,
  imports: [RouterLink, DragListDirective, DragGroupDirective, KebabComponent],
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
  protected readonly itemLabel = DOJO_ITEM_LABEL;
  protected readonly itemIcon = DOJO_ITEM_ICON;
  protected readonly types: readonly DojoBlockType[] = ['section', 'infobox', 'highlight', 'note'];
  protected readonly itemKinds: readonly DojoItemKind[] = ['text', 'level', 'instruction', 'table', 'links'];
  /** Element, für das gerade das Ziel „Verschieben nach …“ gewählt wird */
  protected readonly moving = signal<{ block: string; item: string } | null>(null);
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

  protected add(type: DojoBlockType, at?: number): void {
    const b = newBlock(type);
    this.update((p) => {
      const blocks = [...p.blocks];
      blocks.splice(at ?? blocks.length, 0, b);
      return { ...p, blocks };
    });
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
          const copy = { ...structuredClone(b), id: newBlockId(b.type.slice(0, 3)), items: b.items.map(copyItem) };
          const blocks = [...p.blocks];
          blocks.splice(i + 1, 0, copy);
          return { ...p, blocks };
        }),
    });
    items.push({ label: 'Neuer Abschnitt darunter', run: () => this.add('section', i + 1) });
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

  // ---------- Tags ----------

  /** Enter oder Komma übernimmt den Tag; mehrere durch Komma getrennt möglich */
  protected tagKey(id: string, e: KeyboardEvent): void {
    if (e.key !== 'Enter' && e.key !== ',') return;
    e.preventDefault();
    this.addTags(id, e.target as HTMLInputElement);
  }

  protected addTags(id: string, el: HTMLInputElement): void {
    const parts = el.value.split(',').map((t) => t.trim()).filter(Boolean);
    el.value = '';
    if (!parts.length) return;
    this.patch(id, (b) => {
      const tags = [...(b.tags ?? [])];
      for (const t of parts) if (!tags.includes(t)) tags.push(t);
      return { ...b, tags };
    });
  }

  protected removeTag(id: string, i: number): void {
    this.patch(id, (b) => ({ ...b, tags: (b.tags ?? []).filter((_, k) => k !== i) }));
  }

  protected moveTag(id: string, i: number, d: -1 | 1): void {
    this.patch(id, (b) => ({ ...b, tags: moveItem(b.tags ?? [], i, i + d) }));
  }

  // ---------- Elemente (Text, Level-Block, Anweisung, Tabelle, Verweise) ----------

  protected addItem(blockId: string, kind: DojoItemKind): void {
    const it = newItem(kind);
    this.patch(blockId, (b) => ({ ...b, items: [...b.items, it] }));
    setTimeout(() => document.getElementById(`it-${it.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
  }

  private patchItem(blockId: string, itemId: string, fn: (it: DojoItem) => DojoItem): void {
    this.patch(blockId, (b) => ({ ...b, items: b.items.map((x) => (x.id === itemId ? fn(x) : x)) }));
  }

  protected setItem(blockId: string, itemId: string, field: ItemField, e: Event): void {
    const v = (e.target as HTMLInputElement | HTMLTextAreaElement).value;
    this.patchItem(blockId, itemId, (x) => ({ ...x, [field]: v }) as DojoItem);
  }

  /** Ziehen – innerhalb eines Bausteins oder in einen anderen */
  protected transfer(t: DragTransfer): void {
    this.update((p) => ({ ...p, blocks: transferItem(p.blocks, t.fromList, t.from, t.toList, t.to) }));
  }

  /** Element in einen anderen Baustein (ans Ende) verschieben – Ziel wird aufgeklappt */
  protected moveTo(blockId: string, itemId: string, toBlock: string): void {
    const p = this.plan();
    const src = p.blocks.find((b) => b.id === blockId);
    const dst = p.blocks.find((b) => b.id === toBlock);
    const from = src?.items.findIndex((x) => x.id === itemId) ?? -1;
    this.moving.set(null);
    if (!src || !dst || from < 0) return;
    this.update((q) => ({ ...q, blocks: transferItem(q.blocks, blockId, from, toBlock, dst.items.length) }));
    const n = new Set(this.folded());
    n.delete(toBlock);
    this.folded.set(n);
    setTimeout(() => document.getElementById(`it-${itemId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
  }

  /** Mögliche Ziele für „Verschieben nach …“ */
  protected moveTargets(blockId: string): { id: string; label: string }[] {
    const nums = this.numbers();
    return this.plan()
      .blocks.filter((b) => b.id !== blockId)
      .map((b) => ({ id: b.id, label: `${this.icon[b.type]} ${nums[b.id] ? nums[b.id] + '. ' : ''}${b.title || this.label[b.type]}` }));
  }

  protected itemMenu(b: DojoBlock, bi: number, it: DojoItem, k: number): KebabItem[] {
    const blocks = this.plan().blocks;
    const out: KebabItem[] = [];
    // Nach oben/unten – am Rand weiter in den vorigen bzw. nächsten Baustein
    if (k > 0) out.push({ label: 'Nach oben', run: () => this.transfer({ fromList: b.id, from: k, toList: b.id, to: k - 1 }) });
    else if (bi > 0) {
      const prev = blocks[bi - 1];
      out.push({ label: `Nach oben in „${prev.title || this.label[prev.type]}“`, run: () => this.moveTo(b.id, it.id, prev.id) });
    }
    if (k < b.items.length - 1) out.push({ label: 'Nach unten', run: () => this.transfer({ fromList: b.id, from: k, toList: b.id, to: k + 2 }) });
    else if (bi < blocks.length - 1) {
      const next = blocks[bi + 1];
      out.push({
        label: `Nach unten in „${next.title || this.label[next.type]}“`,
        run: () => {
          this.update((p) => ({ ...p, blocks: transferItem(p.blocks, b.id, k, next.id, 0) }));
          const n = new Set(this.folded());
          n.delete(next.id);
          this.folded.set(n);
        },
      });
    }
    if (blocks.length > 1) out.push({ label: 'Verschieben nach …', run: () => this.moving.set({ block: b.id, item: it.id }) });
    out.push({
      label: 'Duplizieren',
      run: () => this.patch(b.id, (x) => ({ ...x, items: [...x.items.slice(0, k + 1), copyItem(it), ...x.items.slice(k + 1)] })),
    });
    out.push({
      label: 'Löschen',
      danger: true,
      run: () => {
        if (cleanEmpty(it) || confirm(`${this.itemLabel[it.kind]} löschen?`)) this.patch(b.id, (x) => ({ ...x, items: x.items.filter((y) => y.id !== it.id) }));
      },
    });
    return out;
  }

  // ---------- Tabelle (3 Spalten) ----------

  private patchTable(blockId: string, itemId: string, fn: (t: DojoTableItem) => DojoTableItem): void {
    this.patchItem(blockId, itemId, (x) => (x.kind === 'table' ? fn(x) : x));
  }

  protected setCell(blockId: string, itemId: string, row: number, col: number, e: Event): void {
    const v = (e.target as HTMLInputElement | HTMLTextAreaElement).value;
    this.patchTable(blockId, itemId, (t) => {
      if (row < 0) return { ...t, head: [0, 1, 2].map((c) => (c === col ? v : (t.head?.[c] ?? ''))) };
      return { ...t, rows: t.rows.map((r, k) => (k === row ? r.map((c, j) => (j === col ? v : c)) : r)) };
    });
  }

  protected toggleHead(blockId: string, itemId: string): void {
    this.patchTable(blockId, itemId, (t) => (t.head ? { ...t, head: undefined } : { ...t, head: ['', '', ''] }));
  }

  protected addRow(blockId: string, itemId: string, at?: number): void {
    this.patchTable(blockId, itemId, (t) => {
      const rows = [...t.rows];
      rows.splice(at ?? rows.length, 0, ['', '', '']);
      return { ...t, rows };
    });
  }

  protected rowMenu(blockId: string, itemId: string, row: number, count: number): KebabItem[] {
    const out: KebabItem[] = [
      { label: 'Zeile darüber einfügen', run: () => this.addRow(blockId, itemId, row) },
      { label: 'Zeile darunter einfügen', run: () => this.addRow(blockId, itemId, row + 1) },
    ];
    if (row > 0) out.push({ label: 'Nach oben', run: () => this.moveRow(blockId, itemId, row, -1) });
    if (row < count - 1) out.push({ label: 'Nach unten', run: () => this.moveRow(blockId, itemId, row, 1) });
    out.push({ label: 'Zeile löschen', danger: true, run: () => this.removeRow(blockId, itemId, row) });
    return out;
  }

  protected removeRow(blockId: string, itemId: string, row: number): void {
    this.patchTable(blockId, itemId, (t) => ({ ...t, rows: t.rows.filter((_, k) => k !== row) }));
  }

  protected moveRow(blockId: string, itemId: string, row: number, d: -1 | 1): void {
    this.patchTable(blockId, itemId, (t) => ({ ...t, rows: moveItem(t.rows, row, row + d) }));
  }

  // ---------- Verweise ----------

  private patchLinks(blockId: string, itemId: string, fn: (l: DojoLink[]) => DojoLink[]): void {
    this.patchItem(blockId, itemId, (x) => (x.kind === 'links' ? { ...x, links: fn(x.links) } : x));
  }

  protected addLink(blockId: string, itemId: string): void {
    this.patchLinks(blockId, itemId, (l) => [...l, { kind: 'fibel', ref: '' }]);
  }

  protected removeLink(blockId: string, itemId: string, i: number): void {
    this.patchLinks(blockId, itemId, (l) => l.filter((_, k) => k !== i));
  }

  protected setLink(blockId: string, itemId: string, i: number, field: 'kind' | 'ref', e: Event): void {
    const v = (e.target as HTMLSelectElement).value;
    this.patchLinks(blockId, itemId, (l) => l.map((x, k) => (k !== i ? x : field === 'kind' ? { kind: v as DojoLink['kind'], ref: '' } : { ...x, ref: v })));
  }

  // ---------- Textformat: **fett**, Liste, Unterpunkt (immer am Zeilenanfang) ----------

  protected fmt(ta: HTMLTextAreaElement, kind: Fmt, blockId: string, itemId: string): void {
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
    this.patchItem(blockId, itemId, (x) => ({ ...x, text }) as DojoItem);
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

/** true, wenn das Element noch leer ist (Löschen ohne Rückfrage) */
function cleanEmpty(it: DojoItem): boolean {
  switch (it.kind) {
    case 'text':
      return !it.text.trim();
    case 'level':
    case 'instruction':
      return !it.title?.trim() && !it.text.trim();
    case 'table':
      return !it.rows.some((r) => r.some((c) => c.trim())) && !it.head?.some((c) => c.trim());
    case 'links':
      return !it.links.some((l) => l.ref);
  }
}
