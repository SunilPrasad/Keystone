import { Component, computed, inject } from '@angular/core';
import { MatCardModule } from '@angular/material/card';
import { MatTableModule } from '@angular/material/table';
import { Session } from '../../core/session';
import { Role } from '../../data/my-access.repository';

/** Temporary first page after sign-in: who you are, your company, teams and roles.
 *  Replaced by the Rentals Home once it is built. */
@Component({
  imports: [MatCardModule, MatTableModule],
  selector: 'ks-me',
  templateUrl: './me.page.html',
})
export class MePage {
  protected readonly session = inject(Session);
  protected readonly columns = ['team', 'role', 'write'];

  protected readonly isAdminWithoutTwoStep = computed(() => {
    const me = this.session.me();
    return !!me && !me.twoStepDone && me.memberships.some((m) => m.role === 'admin');
  });

  protected roleName(role: Role): string {
    return this.session.me()?.company?.roleNames[role] ?? role;
  }

}
