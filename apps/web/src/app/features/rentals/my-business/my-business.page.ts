import { Component, computed, inject } from '@angular/core';
import { pageData } from '../../../core/page-data';
import { Session } from '../../../core/session';
import { TeamContext } from '../../../core/team-context';
import { IncentiveRepository } from '../../../data/incentive.repository';
import { RentalsRepository } from '../../../data/rentals.repository';
import { personYear } from '../closer-year/closer-figures';
import { CloserYearChartComponent } from '../closer-year/closer-year-chart.component';
import { CloserYearTableComponent } from '../closer-year/closer-year-table.component';
import { loadCloserYear } from '../closer-year/load-closer-year';

/** A Sales Executive's Business tab (spec 17, RNT-HOME-007; SRS §3.4 "Business tab"): their own
 *  figures by month, as a table and a graph. No team or other person's figure (RNT-FUN-011). */
@Component({
  imports: [CloserYearTableComponent, CloserYearChartComponent],
  selector: 'ks-rentals-my-business',
  templateUrl: './my-business.page.html',
  styleUrl: './my-business.page.css',
})
export class MyBusinessPage {
  protected readonly ctx = inject(TeamContext);
  private readonly session = inject(Session);
  private readonly incentives = inject(IncentiveRepository);
  private readonly rentals = inject(RentalsRepository);

  private readonly data = pageData(
    () => {
      const teamId = this.ctx.teamId();
      if (!teamId) return undefined;
      return { teamId, month: this.ctx.month(), runningMonth: this.ctx.runningMonth() };
    },
    ({ teamId, month, runningMonth }) =>
      loadCloserYear(
        this.incentives,
        this.rentals,
        teamId,
        month,
        runningMonth,
        this.session.me()?.company?.fyStartMonth ?? 4,
      ),
  );
  protected readonly error = this.data.error;
  protected readonly isLoading = this.data.isLoading;

  /** The viewer's own roster row: the one marked as theirs in any month of the year. */
  private readonly myRosterId = computed(
    () =>
      (this.data.value() ?? [])
        .flatMap((loaded) => loaded.incentive?.people ?? [])
        .find((person) => person.mine)?.rosterId ?? null,
  );
  protected readonly months = computed(() => {
    const rosterId = this.myRosterId();
    return rosterId ? personYear(this.data.value() ?? [], rosterId) : [];
  });
}
