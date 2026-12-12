import { ChangeDetectionStrategy, Component, HostListener, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { ApkUpdateService } from './core/native/apk-update.service';
import { installNativeLinkHandler } from './core/native/native-links';
import { AppUpdateService } from './core/services/app-update.service';
import { ThemeService } from './core/services/theme.service';
import { ThemePickerComponent } from './shared/theme-picker/theme-picker.component';
import { KataDataService } from './core/services/kata-data.service';

interface NavItem {
  path: string;
  label: string;
}

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, ThemePickerComponent],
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

  protected readonly menuOpen = signal(false);
  protected readonly nav: NavItem[] = [
    { path: '/', label: 'Start' },
    { path: '/kata', label: 'Kata-Trainer' },
    { path: '/kata-des-monats', label: 'Kata des Monats' },
    { path: '/plaene', label: 'Trainingspläne' },
    { path: '/fibel', label: 'Karate-Fibel' },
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
  }

  ngOnInit(): void {
    this.updates.init();
    installNativeLinkHandler();
  }

  @HostListener('document:keydown.escape')
  protected closeMenu(): void {
    this.menuOpen.set(false);
  }

  protected reload(): void {
    location.reload();
  }
}
