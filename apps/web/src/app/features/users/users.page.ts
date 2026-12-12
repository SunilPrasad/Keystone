/**
 * The Users tab (admins, PLT-011): the team's access list — who has which role, can enter data
 * and sees from which month — and the login log. Creating and resetting username logins needs
 * the login server function (supabase/functions/manage-login), not yet deployed.
 */
import { Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { pageData } from '../../core/page-data';
import { TeamContext } from '../../core/team-context';
import { LoginLogEntry, Member, PlatformRepository } from '../../data/platform.repository';
import { MonthNamePipe } from '../../shared/format';
import { openMemberForm, ROLE_LABEL } from './users-forms';

const LOGIN_ACTION: Record<LoginLogEntry['action'], string> = {
  create: 'Created a login for',
  reset: 'Reset the password of',
  deactivate: 'Deactivated',
  reactivate: 'Reactivated',
  grant_admin: 'Gave the admin role to',
  remove_admin: 'Removed the admin role from',
};

@Component({
  imports: [MatButtonModule, MonthNamePipe],
  selector: 'ks-users',
  templateUrl: './users.page.html',
  styleUrl: './users.page.css',
})
export class UsersPage {
  protected readonly ctx = inject(TeamContext);
  private readonly platform = inject(PlatformRepository);
  private readonly dialog = inject(MatDialog);
  private readonly snack = inject(MatSnackBar);

  private readonly data = pageData(
    () => this.ctx.teamId() ?? undefined,
    async (teamId) => {
      const [members, loginLog] = await Promise.all([
        this.platform.members(teamId),
        this.platform.loginLog(teamId),
      ]);
      return { members, loginLog };
    },
  );
  protected readonly error = this.data.error;
  protected readonly isLoading = this.data.isLoading;
  protected readonly members = computed(() => this.data.value()?.members ?? []);
  protected readonly loginLog = computed(() => this.data.value()?.loginLog ?? []);
  private readonly nameByUser = computed(
    () => new Map(this.members().flatMap((m) => (m.userId ? [[m.userId, m.name] as const] : []))),
  );

  protected readonly roleLabel = ROLE_LABEL;

  protected loginLine(entry: LoginLogEntry): string {
    const by = (entry.byUser && this.nameByUser().get(entry.byUser)) || 'Setup';
    return `${by} — ${LOGIN_ACTION[entry.action]} ${entry.targetLabel}`;
  }

  protected async add(): Promise<void> {
    await this.open(null);
  }

  protected async change(member: Member): Promise<void> {
    await this.open(member);
  }

  private async open(member: Member | null): Promise<void> {
    const teamId = this.ctx.teamId();
    if (!teamId) return;
    if (await openMemberForm(this.dialog, this.platform, teamId, member)) {
      this.snack.open(member ? `Saved ${member.name}` : 'Added', undefined, { duration: 3000 });
      this.data.reload();
    }
  }
}
