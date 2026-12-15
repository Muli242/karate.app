import { Injectable, signal } from '@angular/core';

export interface ViewerImage {
  src: string;
  alt: string;
}

/** Öffnet ein Bild im Vollbild-Betrachter (Komponente liegt einmal in der App-Hülle) */
@Injectable({ providedIn: 'root' })
export class ImageViewerService {
  readonly current = signal<ViewerImage | null>(null);

  open(src: string, alt = ''): void {
    this.current.set({ src, alt });
  }

  close(): void {
    this.current.set(null);
  }
}
