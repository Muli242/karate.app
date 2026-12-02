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
    path: 'plaene',
    title: 'Trainingspläne · Karate-Do',
    loadComponent: () =>
      import('./features/plans/plan-list/plan-list.component').then((m) => m.PlanListComponent),
  },
  {
    path: 'plaene/neu',
    title: 'Neuer Trainingsplan · Karate-Do',
    loadComponent: () =>
      import('./features/plans/plan-editor/plan-editor.component').then((m) => m.PlanEditorComponent),
  },
  {
    path: 'plaene/:key',
    title: 'Trainingsplan · Karate-Do',
    loadComponent: () =>
      import('./features/plans/plan-viewer/plan-viewer.component').then((m) => m.PlanViewerComponent),
  },
  {
    path: 'plaene/:key/bearbeiten',
    title: 'Trainingsplan bearbeiten · Karate-Do',
    loadComponent: () =>
      import('./features/plans/plan-editor/plan-editor.component').then((m) => m.PlanEditorComponent),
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
    path: 'einstellungen',
    title: 'Einstellungen · Karate-Do',
    loadComponent: () => import('./features/settings/settings.component').then((m) => m.SettingsComponent),
  },
  {
    path: 'ueber',
    title: 'Über die App · Karate-Do',
    loadComponent: () => import('./features/about/about.component').then((m) => m.AboutComponent),
  },
  { path: '**', redirectTo: '' },
];
