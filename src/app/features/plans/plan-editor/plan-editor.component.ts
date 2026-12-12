import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { MAX_EXPLANATIONS } from '../../../core/models/training-plan.model';
import { PlanStoreService } from '../../../core/services/plan-store.service';
import { StorageService } from '../../../core/services/storage.service';
import { downloadJson, readTextFile, safeFileName } from '../../../core/utils/file.utils';
import { exportPlan, letter, planKeyOf, validatePlan } from '../../../core/utils/plan.utils';
import { IconComponent } from '../../../shared/icon/icon.component';
import { PlanNoticesComponent } from '../shared/plan-notices.component';
import {
  EdExplanation,
  EdState,
  blankState,
  isPristine,
  newBlock,
  newStep,
  newUid,
  nextId,
  stateFromPlan,
  stateToPlan,
} from './editor-state';

/** Ein Entwurf je Plan bzw. für „Neuer Plan“ */
const draftKey = (sourceKey: string | null) => `kdt.planDraft:${sourceKey ?? 'neu'}`;
/** Entwurf des alten TrainingsplanEditor.html */
const LEGACY_DRAFT = 'kihon_editor_draft';

interface Draft {
  sourceKey: string | null;
  state: EdState;
}

const isDraft = (v: unknown): v is Draft =>
  !!v &&
  typeof v === 'object' &&
  'state' in v &&
  !!(v as Draft).state &&
  Array.isArray((v as Draft).state.blocks) &&
  (v as Draft).state.blocks.every((b) => typeof b.uid === 'string' && Array.isArray(b.steps));

type MetaField = keyof EdState['meta'];
type GoalField = keyof EdState['goal'];
type BlockField = 'id' | 'title' | 'kanji';
type StepField = 'id' | 'title' | 'desc' | 'tag';

/** Trainingsplan-Editor – Nachfolger von TrainingsplanEditor.html */
@Component({
  selector: 'app-plan-editor',
  standalone: true,
  imports: [RouterLink, PlanNoticesComponent, IconComponent],
  templateUrl: './plan-editor.component.html',
  styleUrl: './plan-editor.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'route-host' },
})
export class PlanEditorComponent implements OnInit {
  private readonly store = inject(PlanStoreService);
  private readonly storage = inject(StorageService);
  private readonly router = inject(Router);

  /** Routen-Parameter :key – fehlt bei „Neuer Plan“ */
  readonly key = input<string>();

  protected readonly state = signal<EdState>(blankState());
  protected readonly open = signal<ReadonlySet<string>>(new Set());
  protected readonly dirty = signal(false);
  protected readonly restored = signal(false);
  protected readonly notFound = signal(false);
  protected readonly fileErrors = signal<string[]>([]);

  protected readonly validation = computed(() => validatePlan(stateToPlan(this.state())));
  protected readonly errors = computed(() => this.validation().errors);
  protected readonly errorTitle = computed(() => {
    const n = this.errors().length;
    return `${n} Problem${n === 1 ? '' : 'e'} – Speichern und Download erst nach Korrektur möglich:`;
  });

  protected readonly MAX_EX = MAX_EXPLANATIONS;
  protected readonly letter = letter;

  private sourceKey: string | null = null;

  ngOnInit(): void {
    this.sourceKey = this.key() ?? null;
    const draft = this.storage.read(draftKey(this.sourceKey), isDraft);

    if (draft && draft.sourceKey === this.sourceKey && !isPristine(draft.state)) {
      this.state.set(draft.state);
      this.dirty.set(true);
      this.restored.set(true);
    } else if (this.sourceKey) {
      const entry = this.store.get(this.sourceKey);
      if (entry) this.state.set(stateFromPlan(entry.plan));
      else this.notFound.set(true);
    } else {
      this.state.set(this.legacyDraft() ?? blankState());
    }
    const first = this.state().blocks[0];
    if (first) this.open.set(new Set([first.uid]));
  }

  // ---------- Hilfsfunktionen für das Template ----------

  protected val(e: Event): string {
    return (e.target as HTMLInputElement | HTMLTextAreaElement).value;
  }

  protected checked(e: Event): boolean {
    return (e.target as HTMLInputElement).checked;
  }

  protected isOpen(uid: string): boolean {
    return this.open().has(uid);
  }

  protected onToggle(uid: string, e: Event): void {
    const isOpen = (e.target as HTMLDetailsElement).open;
    if (isOpen === this.isOpen(uid)) return;
    const next = new Set(this.open());
    if (isOpen) next.add(uid);
    else next.delete(uid);
    this.open.set(next);
  }

  private openUids(...uids: string[]): void {
    this.open.set(new Set([...this.open(), ...uids]));
  }

  // ---------- Bearbeiten ----------

  private update(fn: (s: EdState) => void): void {
    const s = structuredClone(this.state());
    fn(s);
    this.state.set(s);
    this.dirty.set(true);
    this.storage.write(draftKey(this.sourceKey), { sourceKey: this.sourceKey, state: s } satisfies Draft);
  }

  protected setMeta(field: MetaField, v: string): void {
    this.update((s) => (s.meta[field] = v));
  }

  protected setGoal(field: GoalField, v: string): void {
    this.update((s) => (s.goal[field] = v));
  }

  protected setBlock(bi: number, field: BlockField, v: string): void {
    this.update((s) => (s.blocks[bi][field] = v));
  }

  protected setBlockExpanded(bi: number, v: boolean): void {
    this.update((s) => (s.blocks[bi].defaultExpanded = v));
  }

  protected setStep(bi: number, si: number, field: StepField, v: string): void {
    this.update((s) => (s.blocks[bi].steps[si][field] = v));
  }

  protected setEx(bi: number, si: number, k: number, field: keyof EdExplanation, v: string): void {
    this.update((s) => (s.blocks[bi].steps[si].ex[k][field] = v));
  }

  protected addBlock(): void {
    let uids: string[] = [];
    this.update((s) => {
      const b = newBlock(s);
      s.blocks.push(b);
      uids = [b.uid, b.steps[0].uid];
    });
    this.openUids(...uids);
  }

  protected moveBlock(bi: number, d: number): void {
    this.update((s) => move(s.blocks, bi, d));
  }

  protected removeBlock(bi: number): void {
    const b = this.state().blocks[bi];
    if (!confirm(`Block „${b.title || bi + 1}“ mit allen ${b.steps.length} Schritten löschen?`)) return;
    this.update((s) => s.blocks.splice(bi, 1));
  }

  protected addStep(bi: number): void {
    let uids: string[] = [];
    this.update((s) => {
      const st = newStep(s, bi);
      s.blocks[bi].steps.push(st);
      uids = [s.blocks[bi].uid, st.uid];
    });
    this.openUids(...uids);
  }

  protected moveStep(bi: number, si: number, d: number): void {
    this.update((s) => move(s.blocks[bi].steps, si, d));
  }

  protected duplicateStep(bi: number, si: number): void {
    let uid = '';
    this.update((s) => {
      const src = s.blocks[bi].steps[si];
      const copy = { ...src, uid: newUid(), id: nextId(s, `p${bi}-s`, 1), ex: src.ex.map((e) => ({ ...e })) };
      s.blocks[bi].steps.splice(si + 1, 0, copy);
      uid = copy.uid;
    });
    this.openUids(uid);
  }

  protected removeStep(bi: number, si: number): void {
    const st = this.state().blocks[bi].steps[si];
    if (!confirm(`Schritt „${st.title || si + 1}“ löschen?`)) return;
    this.update((s) => s.blocks[bi].steps.splice(si, 1));
  }

  protected addEx(bi: number, si: number): void {
    this.update((s) => {
      const ex = s.blocks[bi].steps[si].ex;
      if (ex.length < MAX_EXPLANATIONS) ex.push({ general: '', tori: '', uke: '' });
    });
  }

  protected removeEx(bi: number, si: number, k: number): void {
    this.update((s) => s.blocks[bi].steps[si].ex.splice(k, 1));
  }

  // ---------- Speichern, Export, Datei ----------

  protected save(): void {
    if (this.errors().length) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const plan = stateToPlan(this.state());
    const key = planKeyOf(plan);
    if (key !== this.sourceKey && this.store.has(key)) {
      const other = this.store.get(key)?.plan.meta.title;
      if (!confirm(`Es gibt bereits den Plan „${other}“ mit der Kennung „${key}“. Überschreiben?`)) return;
    }
    const saved = this.store.save(plan, { previousKey: this.sourceKey });
    this.clearDraft();
    void this.router.navigate(['/plaene', saved]);
  }

  protected download(): void {
    if (this.errors().length) return;
    const plan = stateToPlan(this.state());
    void downloadJson(`${safeFileName(plan.meta.planId || 'trainingsdaten')}.json`, exportPlan(plan));
  }

  protected discard(): void {
    if (this.dirty() && !confirm('Alle ungespeicherten Änderungen verwerfen?')) return;
    this.clearDraft();
    void this.router.navigate(this.sourceKey && !this.notFound() ? ['/plaene', this.sourceKey] : ['/plaene']);
  }

  /** JSON-Datei in den Editor laden – tolerant, damit auch fehlerhafte Dateien repariert werden können */
  protected async openFile(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (!isPristine(this.state()) && !confirm('Aktuellen Inhalt des Editors durch die Datei ersetzen?')) return;
    try {
      const data: unknown = JSON.parse((await readTextFile(file)).replace(/^﻿/, ''));
      if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Die Datei enthält kein JSON-Objekt.');
      const s = stateFromPlan(data);
      this.fileErrors.set([]);
      this.update((draft) => Object.assign(draft, s));
      this.open.set(new Set(s.blocks[0] ? [s.blocks[0].uid] : []));
    } catch (e) {
      this.fileErrors.set([`„${file.name}“ konnte nicht geladen werden: ${(e as Error).message}`]);
    }
  }

  private clearDraft(): void {
    this.storage.remove(draftKey(this.sourceKey));
    this.dirty.set(false);
  }

  /** Entwurf aus dem alten TrainingsplanEditor.html übernehmen (einmalig) */
  private legacyDraft(): EdState | null {
    type Legacy = { meta?: unknown; goal?: { heading?: unknown; points?: unknown }; blocks?: unknown[] };
    const old = this.storage.read(LEGACY_DRAFT, (v): v is Legacy => !!v && typeof v === 'object');
    if (!old) return null;
    this.storage.remove(LEGACY_DRAFT);
    const points = typeof old.goal?.points === 'string' ? old.goal.points.split('\n') : old.goal?.points;
    const blocks = (old.blocks ?? []).map((b) => {
      const block = b as { steps?: { ex?: unknown[] }[] };
      return { ...block, steps: (block.steps ?? []).map((st) => ({ ...st, explanation: st.ex ?? [] })) };
    });
    const s = stateFromPlan({ ...old, goal: { ...old.goal, points }, blocks });
    return isPristine(s) ? null : s;
  }
}

function move<T>(list: T[], i: number, d: number): void {
  const j = i + d;
  if (j >= 0 && j < list.length) [list[i], list[j]] = [list[j], list[i]];
}
