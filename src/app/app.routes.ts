import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    title: 'Karate-Do Trainer',
    loadComponent: () => import('./features/home/home.component').then((m) => m.HomeComponent),
  },
  {
    path: 'kata',
    title: 'Kata-Trainer · Karate-Do',
    loadComponent: () => import('./features/trainer/trainer.component').then((m) => m.TrainerComponent),
  },
  {
    path: 'kata-des-monats',
    title: 'Kata des Monats · Karate-Do',
    loadComponent: () => import('./features/month/month.component').then((m) => m.MonthComponent),
  },
  {
    path: 'formen',
    title: 'Formen & Anwendung · Karate-Do',
    loadComponent: () =>
      import('./features/plans/plan-list/plan-list.component').then((m) => m.PlanListComponent),
  },
  {
    path: 'formen/neu',
    title: 'Neuer Plan · Formen & Anwendung',
    loadComponent: () =>
      import('./features/plans/plan-editor/plan-editor.component').then((m) => m.PlanEditorComponent),
  },
  {
    path: 'formen/:key',
    title: 'Formen & Anwendung · Karate-Do',
    loadComponent: () =>
      import('./features/plans/plan-viewer/plan-viewer.component').then((m) => m.PlanViewerComponent),
  },
  {
    path: 'formen/:key/bearbeiten',
    title: 'Plan bearbeiten · Formen & Anwendung',
    loadComponent: () =>
      import('./features/plans/plan-editor/plan-editor.component').then((m) => m.PlanEditorComponent),
  },
  {
    path: 'trainingsplaene',
    title: 'Trainingspläne · Karate-Do',
    loadComponent: () => import('./features/dojo/dojo-list/dojo-list.component').then((m) => m.DojoListComponent),
  },
  {
    path: 'trainingsplaene/neu',
    title: 'Neuer Trainingsplan · Karate-Do',
    loadComponent: () => import('./features/dojo/dojo-editor/dojo-editor.component').then((m) => m.DojoEditorComponent),
  },
  {
    path: 'trainingsplaene/:key',
    title: 'Trainingsplan · Karate-Do',
    loadComponent: () => import('./features/dojo/dojo-viewer/dojo-viewer.component').then((m) => m.DojoViewerComponent),
  },
  {
    path: 'trainingsplaene/:key/bearbeiten',
    title: 'Trainingsplan bearbeiten · Karate-Do',
    loadComponent: () => import('./features/dojo/dojo-editor/dojo-editor.component').then((m) => m.DojoEditorComponent),
  },
  {
    path: 'daten',
    title: 'Daten · Karate-Do',
    loadComponent: () => import('./features/data/data.component').then((m) => m.DataComponent),
  },
  {
    path: 'fibel',
    title: 'Karate-Fibel · Karate-Do',
    loadComponent: () => import('./features/fibel/fibel-toc/fibel-toc.component').then((m) => m.FibelTocComponent),
  },
  {
    path: 'fibel/:chapterId',
    title: 'Karate-Fibel · Karate-Do',
    loadComponent: () =>
      import('./features/fibel/fibel-chapter/fibel-chapter.component').then((m) => m.FibelChapterComponent),
  },
  {
    path: 'einstellungen/kata-des-monats',
    title: 'Kata des Monats – Jahresplan · Karate-Do',
    loadComponent: () =>
      import('./features/settings/month-plan/month-plan.component').then((m) => m.MonthPlanComponent),
  },
  {
    path: 'einstellungen',
    title: 'Einstellungen · Karate-Do',
    loadComponent: () => import('./features/settings/settings.component').then((m) => m.SettingsComponent),
  },
  {
    path: 'ueber',
    title: 'Über die App · Karate-Do',
    loadComponent: () => import('./features/about/about.component').then((m) => m.AboutComponent),
  },
  // Frühere Adressen (bis v3.0 „Trainingspläne“) – alte Lesezeichen und Verweise funktionieren weiter
  { path: 'plaene', redirectTo: 'formen' },
  { path: 'plaene/neu', redirectTo: 'formen/neu' },
  { path: 'plaene/:key', redirectTo: 'formen/:key' },
  { path: 'plaene/:key/bearbeiten', redirectTo: 'formen/:key/bearbeiten' },
  { path: '**', redirectTo: '' },
];
