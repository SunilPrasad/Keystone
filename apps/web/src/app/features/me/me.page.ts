import { Component, computed, inject } from '@angular/core';
import { Router } from '@angular/router';
import { Session } from '../../core/session';
import { Role } from '../../data/my-access.repository';

/** Temporary first page after sign-in: who you are, your company, teams and roles.
 *  Replaced by the Rentals Home once it is built. */
@Component({
  selector: 'ks-me',
  template: `
    @if (session.me(); as me) {
      <section class="card wide">
        <h1>You are signed in</h1>
        <dl>
          <dt>Name</dt><dd>{{ me.memberships[0]?.name ?? '—' }}</dd>
          <dt>Username</dt><dd>{{ me.login?.username ?? '(Google)' }}</dd>
          <dt>Company</dt><dd>{{ me.company?.name }} <span class="muted">({{ me.company?.code }})</span></dd>
        </dl>

        <h2>Your teams</h2>
        <table>
          <thead><tr><th>Team</th><th>Role</th><th>Can enter data</th></tr></thead>
          <tbody>
            @for (m of me.memberships; track m.teamId + m.role) {
              <tr>
                <td>{{ m.teamName }}</td>
                <td>{{ roleName(m.role) }}</td>
                <td>{{ m.canWrite ? 'Yes' : 'No' }}</td>
              </tr>
            } @empty {
              <tr><td colspan="3">No active team.</td></tr>
            }
          </tbody>
        </table>

        @if (isAdminWithoutTwoStep()) {
          <p class="note">
            Admin rights are off in this session: admins must complete the second sign-in step
            with an authenticator app (D-024). Setting that up comes later.
          </p>
        }
        <button type="button" (click)="signOut()">Sign out</button>
      </section>
    }
  `,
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
