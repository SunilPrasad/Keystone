import { Component, computed, inject, OnInit } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Session } from '../../core/session';
import { TeamContext } from '../../core/team-context';
import { RentalsRepository } from '../../data/rentals.repository';
import { monthLabel, MonthNamePipe } from '../../shared/format';
import { TeamHeaderComponent } from '../../shared/ui/team-header/team-header.component';

const ROLE_LABEL: Record<string, string> = {
  admin: 'Admin',
  manager: 'Manager',
  coordinator: 'Coordinator',
  executive: 'Sales Executive',
};

/** The Rentals header, tabs and month picker (RNT-OV-005, RNT-OV-006). */
@Component({
  imports: [RouterOutlet, RouterLink, RouterLinkActive, TeamHeaderComponent, MonthNamePipe],
  selector: 'ks-rentals-shell',
  templateUrl: './rentals-shell.page.html',
})
export class RentalsShellPage implements OnInit {
  protected readonly ctx = inject(TeamContext);
  private readonly rentals = inject(RentalsRepository);
  private readonly session = inject(Session);
  private readonly router = inject(Router);

  protected readonly me = this.session.me;
  protected readonly badge = computed(() => {
    const role = [...this.ctx.roles()][0];
    const names = this.me()?.company?.roleNames as Record<string, string> | undefined;
    return role ? `${names?.[role] ?? ROLE_LABEL[role]} view` : '';
  });
  protected readonly facts = computed(() => {
    const run = this.ctx.runningMonth();
    const fy = this.me()?.company?.fyStartMonth ?? 4;
    const y = Number(run.slice(0, 4)) - (Number(run.slice(5, 7)) < fy ? 1 : 0);
    return [
      this.me()?.company?.name ?? '',
      `FY ${y}-${String(y + 1).slice(2)}`,
      'one target line = pod Target',
    ];
  });
  protected readonly label = monthLabel;

  async ngOnInit(): Promise<void> {
    const team = this.ctx.teamId();
    if (!team) return;
    // "Today" comes from the database, in the company's time zone (RNT-TGT-006).
    const s = await this.rentals.monthSummary(team, this.ctx.month()).catch(() => null);
    if (s) this.ctx.setToday(s.today.slice(0, 10));
  }

  protected async signOut(): Promise<void> {
    await this.session.signOut();
    await this.router.navigateByUrl('/sign-in');
  }
}
