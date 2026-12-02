import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'bandeja' },
  { path: 'bandeja', title: 'Bandeja de solicitudes · Vitalia', loadComponent: () => import('./ui/pages/inbox-page').then((m) => m.InboxPage) },
  { path: 'radicar', title: 'Radicar solicitud · Vitalia', loadComponent: () => import('./ui/pages/filing-page').then((m) => m.FilingPage) },
  { path: '**', redirectTo: 'bandeja' },
];
