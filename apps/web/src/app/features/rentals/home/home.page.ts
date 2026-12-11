import { Component, computed, effect, inject, PendingTasks, signal } from '@angular/core';
import { MatCardModule } from '@angular/material/card';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTableModule } from '@angular/material/table';
import { financialYearMonths, paceToDate, stillNeeded, Weekday, workingDaysLeft, ZONE_LABEL, Zone } from '@keystone/rules';
import { Session } from '../../../core/session';
import { TeamContext } from '../../../core/team-context';
import { MonthSummary, RentalsRepository } from '../../../data/rentals.repository';
import { MonthNamePipe, RupeesPipe, RupeesShortPipe } from '../../../shared/format';

/** Rentals Home, team view: brokerage against the target line, zone and pace (RNT-TGT-001 to RNT-TGT-007). */
@Component({
  imports: [MatCardModule, MatProgressBarModule, MatTableModule, RupeesPipe, RupeesShortPipe, MonthNamePipe],
  selector: 'ks-rentals-home',
  templateUrl: './home.page.html',
  styleUrl: './home.page.css',
})
export class HomePage {
  protected readonly ctx = inject(TeamContext);
  private readonly tasks = inject(PendingTasks);
  private readonly rentals = inject(RentalsRepository);
  private readonly session = inject(Session);

  protected readonly summary = signal<MonthSummary | null>(null);
  protected readonly year = signal<MonthSummary[]>([]);
  protected readonly error = signal<string | null>(null);
  protected readonly loading = signal(true);
  protected readonly columns = ['month', 'brokerage', 'target', 'pct', 'zone'];

  protected readonly isRunning = computed(() => this.summary()?.month.slice(0, 10) === this.ctx.runningMonth());
  protected readonly pct = computed(() => {
    const s = this.summary();
    return s && s.target > 0 ? Math.round((s.brokerage / s.target) * 100) : null;
  });
  protected readonly pace = computed(() => {
    const s = this.summary();
    if (!s || !this.isRunning()) return null;
    const off = s.weeklyOff as Weekday[];
    const pace = Math.round(paceToDate(s.target, this.ctx.today(), off));
    return { pace, gap: s.brokerage - pace, daysLeft: workingDaysLeft(this.ctx.today(), off) };
  });
  protected readonly needed = computed(() => {
    const s = this.summary();
    return s ? stillNeeded(s.target, s.brokerage, s.planningNetPerDeal) : null;
  });
  protected readonly yearTotals = computed(() => {
    const closed = this.year().filter((m) => m.month.slice(0, 10) < this.ctx.runningMonth());
    const a = closed.reduce((t, m) => t + m.brokerage, 0);
    const t = closed.reduce((t, m) => t + m.target, 0);
    return { brokerage: a, target: t, gap: a - t, months: closed.length };
  });

  constructor() {
    effect(() => {
      const team = this.ctx.teamId();
      const month = this.ctx.month();
      const run = this.ctx.runningMonth();
      if (team) void this.tasks.run(() => this.load(team, month, run));
    });
  }

  protected zoneLabel(z: Zone | null): string {
    return z ? ZONE_LABEL[z] : '—';
  }

  private async load(team: string, month: string, run: string): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      const fy = this.session.me()?.company?.fyStartMonth ?? 4;
      const months = financialYearMonths(month, fy, run);
      const all = await Promise.all(months.map((m) => this.rentals.monthSummary(team, m)));
      this.year.set(all.filter((s): s is MonthSummary => !!s));
      this.summary.set(all[months.indexOf(month)] ?? (await this.rentals.monthSummary(team, month)));
    } catch (e) {
      this.error.set(e instanceof Error ? e.message : String(e));
    } finally {
      this.loading.set(false);
    }
  }
}
