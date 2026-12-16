import { Injectable, computed, inject, signal } from '@angular/core';
import { moveItem } from '../../shared/drag-list/drag-list.directive';
import { DojoPlan, StoredDojoPlan } from '../models/dojo-plan.model';
import { cleanDojoPlan, normalizeDojoPlan, parseDojoPlan, planKeyOfDojo } from '../utils/dojo-plan.utils';
import { Folder, FolderStore } from './folder-store';
import { StorageService } from './storage.service';

const KEY_PLANS = 'kdt.dojoPlans';
const KEY_FOLDERS = 'kdt.dojoFolders';
const KEY_UI = 'kdt.dojoPlanUi';
const DRAFT_PREFIX = 'kdt.dojoDraft:';

export interface DojoImportResult {
  key: string | null;
  errors: string[];
  warnings: string[];
  replaced: boolean;
}

const isList = (v: unknown): v is StoredDojoPlan[] =>
  Array.isArray(v) && v.every((p) => !!p && typeof p === 'object' && typeof (p as StoredDojoPlan).key === 'string' && !!(p as StoredDojoPlan).plan);
const isUiMap = (v: unknown): v is Record<string, string[]> => !!v && typeof v === 'object' && !Array.isArray(v);

/** Trainingspläne (Dojo) – Speicher, Ordner, Reihenfolge, Auf-/Zuklapp-Zustand und Entwürfe */
@Injectable({ providedIn: 'root' })
export class DojoPlanStoreService {
  private readonly storage = inject(StorageService);
  private readonly _plans = signal<StoredDojoPlan[]>([]);
  /** eingeklappte Blöcke je Plan (getrennt von der Plan-Datei) */
  private readonly collapsed = signal<Record<string, string[]>>({});
  private readonly fs = new FolderStore(KEY_FOLDERS);

  readonly plans = computed(() => this._plans());
  readonly folders = this.fs.folders;
  readonly persistent = signal(true);

  /** nächstes Training (heute oder später, nach Datum) – für die Startseite */
  readonly next = computed(() => {
    const today = new Date().toISOString().slice(0, 10);
    return this._plans()
      .filter((p) => p.plan.date && p.plan.date >= today)
      .sort((a, b) => a.plan.date!.localeCompare(b.plan.date!))[0];
  });

  constructor() {
    // Gespeicherte Pläne normalisieren – wandelt Pläne der Version 1 in Version 2 (Elemente) um
    const stored = (this.storage.read(KEY_PLANS, isList) ?? []).flatMap((p) => {
      const r = normalizeDojoPlan(p.plan);
      return r.plan ? [{ ...p, plan: r.plan }] : [];
    });
    this._plans.set(stored);
    this.collapsed.set(this.storage.read(KEY_UI, isUiMap) ?? {});
  }

  get(key: string | null | undefined): StoredDojoPlan | undefined {
    return key ? this._plans().find((p) => p.key === key) : undefined;
  }

  importText(text: string): DojoImportResult {
    const r = parseDojoPlan(text);
    if (!r.plan) return { key: null, errors: r.errors, warnings: r.warnings, replaced: false };
    const key = planKeyOfDojo(r.plan);
    const replaced = !!this.get(key);
    this.save(r.plan);
    return { key, errors: r.errors, warnings: r.warnings, replaced };
  }

  /** Speichern; `previousKey` beim Bearbeiten (planId geändert → alter Eintrag wird ersetzt, Platz bleibt) */
  save(plan: DojoPlan, previousKey?: string | null): string {
    const clean = cleanDojoPlan(plan);
    const key = planKeyOfDojo(clean);
    const old = this.get(previousKey ?? key);
    const entry: StoredDojoPlan = {
      key,
      plan: clean,
      updatedAt: new Date().toISOString(),
      ...(old?.folderId && this.fs.folder(old.folderId) ? { folderId: old.folderId } : {}),
    };
    const list = this._plans();
    const pos = list.findIndex((p) => p.key === (old?.key ?? key));
    const rest = list.filter((p) => p.key !== key && p.key !== previousKey);
    if (pos >= 0) rest.splice(Math.min(pos, rest.length), 0, entry);
    else rest.push(entry);
    this._plans.set(rest);
    if (previousKey && previousKey !== key) {
      const ui = { ...this.collapsed() };
      if (ui[previousKey]) ui[key] = ui[previousKey];
      delete ui[previousKey];
      this.collapsed.set(ui);
    }
    this.persist();
    return key;
  }

  /** Kopie mit neuer planId („… (Kopie)“) */
  duplicate(key: string): string | null {
    const p = this.get(key);
    if (!p) return null;
    let n = 2;
    let id = `${p.plan.planId}-kopie`;
    while (this.get(planKeyOfDojo({ planId: id, title: '' }))) id = `${p.plan.planId}-kopie-${n++}`;
    return this.save({ ...structuredClone(p.plan), planId: id, title: `${p.plan.title} (Kopie)` });
  }

  remove(key: string): void {
    this._plans.set(this._plans().filter((p) => p.key !== key));
    const ui = { ...this.collapsed() };
    delete ui[key];
    this.collapsed.set(ui);
    this.clearDraft(key);
    this.persist();
  }

  // ---------- Ordner und Reihenfolge ----------

  folder(id?: string): Folder | undefined {
    return this.fs.folder(id);
  }

  addFolder(name: string): Folder {
    return this.fs.add(name);
  }

  renameFolder(id: string, name: string): void {
    this.fs.rename(id, name);
  }

  removeFolder(id: string): void {
    this.fs.remove(id);
    this._plans.set(this._plans().map((p) => (p.folderId === id ? withoutFolder(p) : p)));
    this.persist();
  }

  reorderFolders(from: number, to: number): void {
    this.fs.reorder(from, to);
  }

  folderOf(p: StoredDojoPlan): string {
    return p.folderId && this.fs.folder(p.folderId) ? p.folderId : '';
  }

  setFolder(key: string, folderId?: string): void {
    this._plans.set(this._plans().map((p) => (p.key !== key ? p : folderId ? { ...p, folderId } : withoutFolder(p))));
    this.persist();
  }

  moveTo(fromKey: string, toKey: string): void {
    const list = this._plans();
    this._plans.set(moveItem(list, list.findIndex((p) => p.key === fromKey), list.findIndex((p) => p.key === toKey)));
    this.persist();
  }

  /** Nach Datum sortieren (ohne Datum ans Ende), innerhalb der Ordner */
  sortByDate(): void {
    const list = [...this._plans()];
    list.sort((a, b) => (a.plan.date ?? '9999').localeCompare(b.plan.date ?? '9999') || a.plan.title.localeCompare(b.plan.title, 'de'));
    this._plans.set(list);
    this.persist();
  }

  // ---------- Auf-/Zuklapp-Zustand ----------

  isCollapsed(key: string, blockId: string): boolean {
    return this.collapsed()[key]?.includes(blockId) ?? false;
  }

  setCollapsed(key: string, blockIds: readonly string[], collapsed: boolean): void {
    const cur = new Set(this.collapsed()[key] ?? []);
    for (const id of blockIds) {
      if (collapsed) cur.add(id);
      else cur.delete(id);
    }
    this.collapsed.set({ ...this.collapsed(), [key]: [...cur] });
    this.storage.write(KEY_UI, this.collapsed());
  }

  // ---------- Entwürfe (Editor) ----------

  readDraft(key: string): DojoPlan | null {
    const raw = this.storage.read(DRAFT_PREFIX + key, (v): v is unknown => !!v);
    if (!raw) return null;
    const r = normalizeDojoPlan(raw);
    // Entwürfe dürfen unvollständig sein (z. B. Titel fehlt) – dann tolerant übernehmen
    if (r.plan) return r.plan;
    if (typeof raw !== 'object' || !Array.isArray((raw as DojoPlan).blocks)) return null;
    // Titel fehlt o. Ä.: mit Platzhalter normalisieren (wandelt auch alte Entwürfe in Version 2 um), dann Kopf zurücksetzen
    const o = raw as Record<string, unknown>;
    const r2 = normalizeDojoPlan({ ...o, title: 'Entwurf' });
    return r2.plan ? { ...r2.plan, title: typeof o['title'] === 'string' ? o['title'] : '', planId: typeof o['planId'] === 'string' ? o['planId'] : '' } : null;
  }

  writeDraft(key: string, plan: DojoPlan): void {
    this.storage.write(DRAFT_PREFIX + key, plan);
  }

  clearDraft(key: string): void {
    this.storage.remove(DRAFT_PREFIX + key);
  }

  // ---------- Datensicherung (Menü „Daten“) ----------

  exportData(): { dojoFolders: Folder[]; dojoPlans: StoredDojoPlan[] } {
    return { dojoFolders: this.folders(), dojoPlans: this._plans() };
  }

  importData(raw: { dojoFolders?: unknown; dojoPlans?: unknown }): { added: number; replaced: number; skipped: number } {
    this.fs.merge(raw.dojoFolders);
    let added = 0;
    let replaced = 0;
    let skipped = 0;
    for (const p of Array.isArray(raw.dojoPlans) ? raw.dojoPlans : []) {
      const r = this.importText(JSON.stringify(p?.plan ?? p));
      if (!r.key) {
        skipped++;
        continue;
      }
      if (r.replaced) replaced++;
      else added++;
      if (typeof p?.folderId === 'string' && this.fs.folder(p.folderId)) this.setFolder(r.key, p.folderId);
    }
    return { added, replaced, skipped };
  }

  private persist(): void {
    this.persistent.set(this.storage.write(KEY_PLANS, this._plans()) && this.storage.write(KEY_UI, this.collapsed()));
  }
}

function withoutFolder(p: StoredDojoPlan): StoredDojoPlan {
  const { folderId: _f, ...rest } = p;
  return rest;
}
