import { Injectable } from '@angular/core';

/**
 * Robuster Zugriff auf localStorage: Defekte Einträge, volle Speicher oder
 * gesperrter Storage (privater Modus) führen nicht mehr zum Absturz der App.
 */
@Injectable({ providedIn: 'root' })
export class StorageService {
  read<T>(key: string, guard: (v: unknown) => v is T): T | null {
    try {
      const raw = localStorage.getItem(key);
      if (raw === null) return null;
      const value: unknown = JSON.parse(raw);
      return guard(value) ? value : null;
    } catch {
      return null;
    }
  }

  write(key: string, value: unknown): boolean {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      console.warn(`Speichern von "${key}" fehlgeschlagen`, e);
      return false;
    }
  }

  remove(key: string): void {
    try {
      localStorage.removeItem(key);
    } catch {
      /* ignorieren */
    }
  }

  /** Bittet den Browser, die App-Daten nicht automatisch zu löschen (wichtig für PWAs). */
  async requestPersistence(): Promise<void> {
    try {
      if (navigator.storage?.persist && !(await navigator.storage.persisted())) {
        await navigator.storage.persist();
      }
    } catch {
      /* nicht unterstützt */
    }
  }
}
