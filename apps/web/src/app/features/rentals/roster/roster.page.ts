import { Component, computed, effect, inject, PendingTasks, signal } from '@angular/core';
import { MatCardModule } from '@angular/material/card';
import { MatTableModule } from '@angular/material/table';
import { TeamContext } from '../../../core/team-context';
import { RentalsRepository, RosterRow, Seat } from '../../../data/rentals.repository';
import { DayPipe, MonthNamePipe, RupeesPipe } from '../../../shared/format';

const SEAT: Record<Seat, string> = {
  manager: 'Manager',
  executive: 'Sales Executive',
  coordinator: 'Coordinator',
  none: '—',
};

/** Plan › Roster: who is on the team, their seat and fixed pay (RNT-OV-004). Read-only for now. */
@Component({
  imports: [MatCardModule, MatTableModule, RupeesPipe, DayPipe, MonthNamePipe],
  selector: 'ks-rentals-roster',
  templateUrl: './roster.page.html',
  styleUrl: './roster.page.css',
})
export class RosterPage {
  protected readonly ctx = inject(TeamContext);
  private readonly tasks = inject(PendingTasks);
  private readonly rentals = inject(RentalsRepository);

  protected readonly rows = signal<RosterRow[]>([]);
  protected readonly error = signal<string | null>(null);
  protected readonly seesPay = computed(() => this.rows().some((r) => r.pay.length > 0));
  protected readonly columns = computed(() => [
    'name',
    'designation',
    'seat',
    'joined',
    'left',
    'pod',
    ...(this.seesPay() ? ['fixed'] : []),
  ]);

  constructor() {
    effect(() => {
      const team = this.ctx.teamId();
      if (team) void this.tasks.run(() => this.load(team));
    });
  }

  protected seat(s: Seat): string {
    return SEAT[s];
  }

  /** Fixed pay in force in the chosen month, or null when not visible. */
  protected fixed(r: RosterRow): { fixed: number; from: string } | null {
    const p = r.pay.find((x) => x.fromMonth <= this.ctx.month());
    return p ? { fixed: p.fixed, from: p.fromMonth } : null;
  }

  protected onTeam(r: RosterRow): boolean {
    const m = this.ctx.month();
    const last = `${m.slice(0, 8)}31`;
    return r.joinedOn <= last && (!r.leftOn || r.leftOn >= m);
  }

  private async load(team: string): Promise<void> {
    try {
      this.rows.set(await this.rentals.roster(team));
    } catch (e) {
      this.error.set(e instanceof Error ? e.message : String(e));
    }
  }
}
