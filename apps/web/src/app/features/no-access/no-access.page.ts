import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { Session } from '../../core/session';

@Component({
  selector: 'ks-no-access',
  template: `
    <section class="card">
      <h1>No access yet</h1>
      <p>{{ session.me()?.noAccessReason }}</p>
      <button type="button" (click)="signOut()">Sign out</button>
    </section>
  `,
})
export class NoAccessPage {
  protected readonly session = inject(Session);
  private readonly router = inject(Router);

  protected async signOut(): Promise<void> {
    await this.session.signOut();
    await this.router.navigateByUrl('/sign-in');
  }
}
