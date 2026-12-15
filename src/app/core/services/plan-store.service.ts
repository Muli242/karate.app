import { Injectable, computed, inject, signal } from '@angular/core';
import { PlanBlock, StoredPlan, TrainingPlan } from '../models/training-plan.model';
import { cleanPlan, parsePlan, planKeyOf } from '../utils/plan.utils';
import { moveItem } from '../../shared/drag-list/drag-list.directive';
import { Folder, FolderStore } from './folder-store';
import { StorageService } from './storage.service';

const KEY_PLANS = 'kdt.trainingPlans';
const KEY_UI = 'kdt.trainingPlanUi';
const KEY_FOLDERS = 'kdt.planFolders';
/** gesetzt, sobald die Reihenfolge einmal von alphabetisch auf „von Hand“ umgestellt wurde */
const KEY_ORDER = 'kdt.planOrderManual';
/** Schlüssel des alten TrainingsplanLoader.html (wird einmalig übernommen) */
const LEGACY_PLAN = 'kihon_custom_trainingsplan';

/** Auf-/Zuklapp-Zustand je Plan – ein Eintrag pro Plan statt einem localStorage-Key pro Karte */
interface PlanUi {
  blocks: Record<string, boolean>;
  steps: Record<string, boolean>;
}

export interface ImportResult {
  key: string | null;
  errors: string[];
  warnings: string[];
  /** true, wenn ein vorhandener Plan mit gleichem Schlüssel ersetzt wurde */
  replaced: boolean;
}

const isPlanList = (v: unknown): v is StoredPlan[] =>
  Array.isArray(v) &&
  v.every((p) => !!p && typeof p === 'object' && typeof (p as StoredPlan).key === 'string' && !!(p as StoredPlan).plan);
const isUiMap = (v: unknown): v is Record<string, PlanUi> => !!v && typeof v === 'object' && !Array.isArray(v);

@Injectable({ providedIn: 'root' })
export class PlanStoreService {
  private readonly storage = inject(StorageService);

  private readonly _plans = signal<StoredPlan[]>([]);
  private readonly ui = signal<Record<string, PlanUi>>({});

  /** Reihenfolge wie gespeichert (per Ziehen bzw. „nach oben/unten“ änderbar) */
  readonly plans = computed(() => this._plans());

  private readonly fs = new FolderStore(KEY_FOLDERS);
  readonly folders = this.fs.folders;
  /** false, wenn der Browser-Speicher nicht nutzbar ist (Pläne gelten dann nur für diese Sitzung) */
  readonly persistent = signal(true);

  constructor() {
    // Gespeicherte Pläne erneut prüfen – defekte Einträge werden verworfen statt die App zu blockieren
    const stored = (this.storage.read(KEY_PLANS, isPlanList) ?? []).filter((p) => !parsePlan(JSON.stringify(p.plan)).errors.length);
    // Einmalige Umstellung: bisher alphabetisch angezeigt → diese Reihenfolge als Startpunkt übernehmen
    if (!this.storage.read(KEY_ORDER, (v): v is boolean => typeof v === 'boolean')) {
      stored.sort((a, b) => a.plan.meta.title.localeCompare(b.plan.meta.title, 'de'));
      this.storage.write(KEY_ORDER, true);
    }
    this._plans.set(stored);
    this.ui.set(this.storage.read(KEY_UI, isUiMap) ?? {});
    this.migrateLegacy();
  }

  get(key: string | null | undefined): StoredPlan | undefined {
    return key ? this._plans().find((p) => p.key === key) : undefined;
  }

  has(key: string): boolean {
    return this._plans().some((p) => p.key === key);
  }

  /** JSON-Text importieren. Ungültige Dateien werden nicht übernommen. */
  importText(text: string, source?: string): ImportResult {
    const { plan, errors, warnings } = parsePlan(text);
    if (!plan) return { key: null, errors, warnings, replaced: false };
    const key = planKeyOf(plan);
    const replaced = this.has(key);
    this.save(plan, { source });
    return { key, errors, warnings, replaced };
  }

  /**
   * Plan speichern. `previousKey`: bisheriger Schlüssel beim Bearbeiten
   * (ändert sich z. B. durch eine neue planId → alter Eintrag wird ersetzt).
   */
  save(plan: TrainingPlan, opts: { previousKey?: string | null; source?: string } = {}): string {
    const clean = cleanPlan(plan);
    const key = planKeyOf(clean);
    const old = opts.previousKey ? this.get(opts.previousKey) : this.get(key);
    const entry: StoredPlan = {
      key,
      plan: clean,
      updatedAt: new Date().toISOString(),
      source: opts.source ?? old?.source,
      ...(old?.folderId && this.fs.folder(old.folderId) ? { folderId: old.folderId } : {}),
    };
    // Bearbeitete bzw. ersetzte Pläne behalten ihren Platz, neue kommen ans Ende
    const list = this._plans();
    const pos = list.findIndex((p) => p.key === (old?.key ?? key));
    const rest = list.filter((p) => p.key !== key && p.key !== opts.previousKey);
    if (pos >= 0) rest.splice(Math.min(pos, rest.length), 0, entry);
    else rest.push(entry);
    this._plans.set(rest);
    if (opts.previousKey && opts.previousKey !== key) this.moveUi(opts.previousKey, key);
    this.persist();
    return key;
  }

  remove(key: string): void {
    this._plans.set(this._plans().filter((p) => p.key !== key));
    const ui = { ...this.ui() };
    delete ui[key];
    this.ui.set(ui);
    this.persist();
  }

  // ---------- Datensicherung (Menü „Daten“) ----------

  /** Alle eigenen Pläne mit Ordnern und Reihenfolge */
  exportData(): { planFolders: Folder[]; plans: StoredPlan[] } {
    return { planFolders: this.folders(), plans: this._plans() };
  }

  /** Sicherung übernehmen: gleiche Pläne (Schlüssel) werden ersetzt, neue ergänzt; ungültige übersprungen */
  importData(raw: { planFolders?: unknown; plans?: unknown }): { added: number; replaced: number; skipped: number } {
    this.fs.merge(raw.planFolders);
    let added = 0;
    let replaced = 0;
    let skipped = 0;
    for (const p of Array.isArray(raw.plans) ? raw.plans : []) {
      const res = this.importText(JSON.stringify(p?.plan ?? p), 'Datensicherung');
      if (!res.key) {
        skipped++;
        continue;
      }
      if (res.replaced) replaced++;
      else added++;
      const folderId = typeof p?.folderId === 'string' && this.fs.folder(p.folderId) ? p.folderId : undefined;
      if (folderId) this.setFolder(res.key, folderId);
    }
    return { added, replaced, skipped };
  }

  // ---------- Ordner und Reihenfolge ----------

  folder(id?: string) {
    return this.fs.folder(id);
  }

  addFolder(name: string) {
    return this.fs.add(name);
  }

  renameFolder(id: string, name: string): void {
    this.fs.rename(id, name);
  }

  /** Ordner löschen – die Pläne darin bleiben erhalten und landen auf der obersten Ebene */
  removeFolder(id: string): void {
    this.fs.remove(id);
    this._plans.set(this._plans().map((p) => (p.folderId === id ? withoutFolder(p) : p)));
    this.persist();
  }

  reorderFolders(from: number, to: number): void {
    this.fs.reorder(from, to);
  }

  /** gültiger Ordner eines Plans ('' = oberste Ebene) */
  folderOf(p: StoredPlan): string {
    return p.folderId && this.fs.folder(p.folderId) ? p.folderId : '';
  }

  setFolder(key: string, folderId?: string): void {
    this._plans.set(this._plans().map((p) => (p.key !== key ? p : folderId ? { ...p, folderId } : withoutFolder(p))));
    this.persist();
  }

  /** Plan `fromKey` an die Stelle von `toKey` verschieben */
  moveTo(fromKey: string, toKey: string): void {
    const list = this._plans();
    this._plans.set(moveItem(list, list.findIndex((p) => p.key === fromKey), list.findIndex((p) => p.key === toKey)));
    this.persist();
  }

  // ---------- Auf-/Zuklapp-Zustand ----------

  isBlockOpen(key: string, block: PlanBlock): boolean {
    return this.ui()[key]?.blocks[block.id] ?? !!block.defaultExpanded;
  }

  isStepOpen(key: string, stepId: string): boolean {
    return this.ui()[key]?.steps[stepId] ?? false;
  }

  setBlocksOpen(key: string, blockIds: readonly string[], open: boolean): void {
    this.patchUi(key, (u) => blockIds.forEach((id) => (u.blocks[id] = open)));
  }

  setStepOpen(key: string, stepId: string, open: boolean): void {
    this.patchUi(key, (u) => (u.steps[stepId] = open));
  }

  private patchUi(key: string, fn: (u: PlanUi) => void): void {
    const current = this.ui()[key];
    const next: PlanUi = { blocks: { ...current?.blocks }, steps: { ...current?.steps } };
    fn(next);
    this.ui.set({ ...this.ui(), [key]: next });
    this.storage.write(KEY_UI, this.ui());
  }

  private moveUi(from: string, to: string): void {
    const ui = { ...this.ui() };
    if (ui[from]) {
      ui[to] = ui[from];
      delete ui[from];
      this.ui.set(ui);
    }
  }

  private persist(): void {
    const ok = this.storage.write(KEY_PLANS, this._plans()) && this.storage.write(KEY_UI, this.ui());
    this.persistent.set(ok);
  }

  private migrateLegacy(): void {
    const raw = this.storage.read(LEGACY_PLAN, (v): v is object => !!v && typeof v === 'object');
    if (!raw) return;
    const result = this.importText(JSON.stringify(raw), 'TrainingsplanLoader');
    if (result.key) this.storage.remove(LEGACY_PLAN);
  }
}

function withoutFolder(p: StoredPlan): StoredPlan {
  const { folderId: _f, ...rest } = p;
  return rest;
}
