import { Component, computed, inject } from '@angular/core';
import { Router } from '@angular/router';
import { Session } from '../../core/session';
import { Role } from '../../data/my-access.repository';

/** Temporary first page after sign-in: who you are, your company, teams and roles.
 *  Replaced by the Rentals Home once it is built. */
@Component({
  selector: 'ks-me',
  templateUrl: './me.page.html',
})
export class MePage {
  protected readonly session = inject(Session);
  private readonly router = inject(Router);

  protected readonly isAdminWithoutTwoStep = computed(() => {
    const me = this.session.me();
    return !!me && !me.twoStepDone && me.memberships.some((m) => m.role === 'admin');
  });

  protected roleName(role: Role): string {
    return this.session.me()?.company?.roleNames[role] ?? role;
  }

  protected async signOut(): Promise<void> {
    await this.session.signOut();
    await this.router.navigateByUrl('/sign-in');
  }
}
