import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { SwUpdate, VersionReadyEvent } from '@angular/service-worker';
import { filter } from 'rxjs';

/**
 * Erkennt neue App-Versionen. Ersetzt den alten "Cache-First für immer"-Service-Worker,
 * der Updates nie ausgeliefert hat.
 */
@Injectable({ providedIn: 'root' })
export class AppUpdateService {
  private readonly sw = inject(SwUpdate);
  private readonly destroyRef = inject(DestroyRef);

  readonly updateReady = signal(false);

  init(): void {
    if (!this.sw.isEnabled) return;

    this.sw.versionUpdates
      .pipe(
        filter((e): e is VersionReadyEvent => e.type === 'VERSION_READY'),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => this.updateReady.set(true));

    this.sw.unrecoverable.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => location.reload());

    // Beim Zurückkehren in die App nach Updates schauen
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') this.check();
    });
  }

  check(): void {
    this.sw.checkForUpdate().catch(() => undefined);
  }

  async activate(): Promise<void> {
    try {
      await this.sw.activateUpdate();
    } finally {
      location.reload();
    }
  }
}
