import { Routes } from '@angular/router';
import { onlyWhen } from './core/session.guard';

export const routes: Routes = [
  { path: '', canActivate: [onlyWhen('ready')], loadComponent: () => import('./features/me/me.page').then((m) => m.MePage) },
  { path: 'sign-in', canActivate: [onlyWhen('signed-out')], loadComponent: () => import('./features/sign-in/sign-in.page').then((m) => m.SignInPage) },
  { path: 'set-password', canActivate: [onlyWhen('set-password')], loadComponent: () => import('./features/set-password/set-password.page').then((m) => m.SetPasswordPage) },
  { path: 'no-access', canActivate: [onlyWhen('no-access')], loadComponent: () => import('./features/no-access/no-access.page').then((m) => m.NoAccessPage) },
  { path: '**', redirectTo: '' },
];
