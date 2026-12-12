import { Routes } from '@angular/router';
import { onlyWhen } from './core/session.guard';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'rentals' },
  {
    path: 'rentals',
    canActivate: [onlyWhen('ready')],
    loadComponent: () =>
      import('./features/rentals/rentals-shell.page').then((m) => m.RentalsShellPage),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'home' },
      {
        path: 'home',
        loadComponent: () => import('./features/rentals/home/home.page').then((m) => m.HomePage),
      },
      {
        path: 'my-business',
        loadComponent: () =>
          import('./features/rentals/my-business/my-business.page').then((m) => m.MyBusinessPage),
      },
      {
        path: 'business',
        loadComponent: () =>
          import('./features/rentals/business/business.page').then((m) => m.BusinessPage),
      },
      {
        path: 'deals',
        loadComponent: () => import('./features/rentals/deals/deals.page').then((m) => m.DealsPage),
      },
      {
        path: 'inventory',
        loadComponent: () =>
          import('./features/rentals/inventory/inventory.page').then((m) => m.InventoryPage),
      },
      {
        path: 'sourcing',
        loadComponent: () =>
          import('./features/rentals/sourcing/sourcing.page').then((m) => m.SourcingPage),
      },
      {
        path: 'incentives',
        loadComponent: () =>
          import('./features/rentals/incentives/incentives.page').then((m) => m.IncentivesPage),
      },
      {
        path: 'payroll',
        loadComponent: () =>
          import('./features/rentals/payroll/payroll.page').then((m) => m.PayrollPage),
      },
      {
        path: 'plan',
        loadComponent: () => import('./features/rentals/plan/plan.page').then((m) => m.PlanPage),
      },
      {
        path: 'help',
        loadComponent: () => import('./features/rentals/help/help.page').then((m) => m.HelpPage),
      },
      {
        path: 'log',
        loadComponent: () => import('./features/log/log.page').then((m) => m.LogPage),
      },
      {
        path: 'users',
        loadComponent: () => import('./features/users/users.page').then((m) => m.UsersPage),
      },
    ],
  },
  {
    path: 'me',
    canActivate: [onlyWhen('ready')],
    loadComponent: () => import('./features/me/me.page').then((m) => m.MePage),
  },
  {
    path: 'sign-in',
    canActivate: [onlyWhen('signed-out')],
    loadComponent: () => import('./features/sign-in/sign-in.page').then((m) => m.SignInPage),
  },
  {
    path: 'set-password',
    canActivate: [onlyWhen('set-password')],
    loadComponent: () =>
      import('./features/set-password/set-password.page').then((m) => m.SetPasswordPage),
  },
  {
    path: 'two-step',
    canActivate: [onlyWhen('two-step')],
    loadComponent: () => import('./features/two-step/two-step.page').then((m) => m.TwoStepPage),
  },
  {
    path: 'no-access',
    canActivate: [onlyWhen('no-access')],
    loadComponent: () => import('./features/no-access/no-access.page').then((m) => m.NoAccessPage),
  },
  { path: '**', redirectTo: '' },
];
