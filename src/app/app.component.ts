import { ChangeDetectionStrategy, Component, HostListener, OnInit, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { ApkUpdateService } from './core/native/apk-update.service';
import { BackNavigationService } from './core/native/back-navigation.service';
import { OrientationService } from './core/native/orientation.service';
import { installNativeLinkHandler } from './core/native/native-links';
import { AppUpdateService } from './core/services/app-update.service';
import { ThemeService } from './core/services/theme.service';
import { ImageViewerComponent } from './shared/image-viewer/image-viewer.component';
import { ThemePickerComponent } from './shared/theme-picker/theme-picker.component';
import { KataDataService } from './core/services/kata-data.service';

interface NavItem {
  path: string;
  label: string;
}

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, ThemePickerComponent, ImageViewerComponent],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppComponent implements OnInit {
  protected readonly data = inject(KataDataService);
  protected readonly updates = inject(AppUpdateService);
  /** APK: sucht beim Start in den GitHub-Releases nach einer neueren Version */
  protected readonly apk = inject(ApkUpdateService);
  /** Wird hier injiziert, damit das Design beim Start angewendet wird */
  protected readonly theme = inject(ThemeService);
  /** gespeicherte Bildschirmausrichtung schon beim Start setzen */
  private readonly orientation = inject(OrientationService);

  private readonly backNav = inject(BackNavigationService);
  protected readonly menuOpen = signal(false);
  protected readonly nav: NavItem[] = [
    { path: '/', label: 'Start' },
    { path: '/kata', label: 'Kata-Trainer' },
    { path: '/kata-des-monats', label: 'Kata des Monats' },
    { path: '/formen', label: 'Formen & Anwendung' },
    { path: '/trainingsplaene', label: 'Trainingspläne' },
    { path: '/fibel', label: 'Karate-Fibel' },
    { path: '/daten', label: 'Daten' },
    { path: '/einstellungen', label: 'Einstellungen' },
    { path: '/ueber', label: 'Über die App' },
  ];

  constructor() {
    inject(Router)
      .events.pipe(
        filter((e) => e instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.menuOpen.set(false));

    // Android-Zurück: offenes Hauptmenü zuerst schließen
    let unregister: (() => void) | null = null;
    effect(() => {
      unregister?.();
      unregister = this.menuOpen() ? this.backNav.register(() => (this.menuOpen() ? (this.menuOpen.set(false), true) : false)) : null;
    });
  }

  ngOnInit(): void {
    this.updates.init();
    installNativeLinkHandler();
    this.backNav.init();
  }

  @HostListener('document:keydown.escape')
  protected closeMenu(): void {
    this.menuOpen.set(false);
  }

  protected reload(): void {
    location.reload();
  }
}
