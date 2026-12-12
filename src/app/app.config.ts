import { provideHttpClient, withFetch } from '@angular/common/http';
import { APP_INITIALIZER, ApplicationConfig, inject, isDevMode, provideZoneChangeDetection } from '@angular/core';
import { provideRouter, withComponentInputBinding, withHashLocation, withInMemoryScrolling } from '@angular/router';
import { provideServiceWorker } from '@angular/service-worker';
import { Capacitor } from '@capacitor/core';
import { routes } from './app.routes';
import { KataDataService } from './core/services/kata-data.service';
import { StorageService } from './core/services/storage.service';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    // Hash-Routing: funktioniert auf GitHub Pages ohne 404-Umleitung, auch bei Deep-Links
    provideRouter(
      routes,
      withHashLocation(),
      withComponentInputBinding(),
      withInMemoryScrolling({ scrollPositionRestoration: 'top' }),
    ),
    provideHttpClient(withFetch()),
    provideServiceWorker('ngsw-worker.js', {
      // In der APK ist die App fest eingebaut – ein Service Worker wäre dort überflüssig und würde Updates verzögern
      enabled: !isDevMode() && !Capacitor.isNativePlatform(),
      registrationStrategy: 'registerWhenStable:30000',
    }),
    {
      provide: APP_INITIALIZER,
      multi: true,
      useFactory: () => {
        const data = inject(KataDataService);
        const storage = inject(StorageService);
        return () => {
          void storage.requestPersistence();
          return data.load();
        };
      },
    },
  ],
};
