import { signal } from '@angular/core';
import { moveItem } from '../../shared/drag-list/drag-list.directive';

export interface Folder {
  id: string;
  name: string;
}

const newId = () => globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36) + Math.random().toString(36).slice(2);

/** Ordnerliste (eine Ebene) mit eigenem Speicherschlüssel – gleiches Verfahren wie im Fitness Trainer */
export class FolderStore {
  readonly folders = signal<Folder[]>([]);

  constructor(private readonly key: string) {
    this.folders.set(this.read());
  }

  folder(id?: string): Folder | undefined {
    return id ? this.folders().find((f) => f.id === id) : undefined;
  }

  add(name: string): Folder {
    const f = { id: newId(), name: name.trim().slice(0, 60) };
    this.set([...this.folders(), f]);
    return f;
  }

  rename(id: string, name: string): void {
    this.set(this.folders().map((f) => (f.id === id ? { ...f, name: name.trim().slice(0, 60) } : f)));
  }

  remove(id: string): void {
    this.set(this.folders().filter((f) => f.id !== id));
  }

  reorder(from: number, to: number): void {
    this.set(moveItem(this.folders(), from, to));
  }

  /** Ordner aus einer Sicherung übernehmen (gleiche id = umbenennen, neue ergänzen) */
  merge(raw: unknown): void {
    if (!Array.isArray(raw)) return;
    let all = [...this.folders()];
    for (const f of raw) {
      if (!f || typeof f.id !== 'string' || !f.id || typeof f.name !== 'string' || !f.name.trim()) continue;
      const n = { id: f.id, name: f.name.trim().slice(0, 60) };
      all = all.some((x) => x.id === n.id) ? all.map((x) => (x.id === n.id ? n : x)) : [...all, n];
    }
    this.set(all);
  }

  private set(list: Folder[]): void {
    this.folders.set(list);
    try {
      localStorage.setItem(this.key, JSON.stringify(list));
    } catch {
      /* ignorieren */
    }
  }

  private read(): Folder[] {
    try {
      const raw = JSON.parse(localStorage.getItem(this.key) ?? '[]');
      return Array.isArray(raw)
        ? raw.filter((f) => f && typeof f.id === 'string' && typeof f.name === 'string').map((f) => ({ id: f.id, name: f.name }))
        : [];
    } catch {
      return [];
    }
  }
}
