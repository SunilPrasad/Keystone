/**
 * The Payroll tab (SRS §3.10, RNT-OV-006: admin and manager): the team's monthly salary sheet,
 * Team Salary and its share of brokerage, Copy for Accounts, and the month lock (PLT-015).
 */
import { Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatSnackBar } from '@angular/material/snack-bar';
import { pageData } from '../../../core/page-data';
import { TeamContext } from '../../../core/team-context';
import { IncentiveRepository } from '../../../data/incentive.repository';
import { PayrollRepository } from '../../../data/payroll.repository';
import { PlatformRepository } from '../../../data/platform.repository';
import { RentalsRepository } from '../../../data/rentals.repository';
import { monthLabel, MonthNamePipe, RupeesPipe } from '../../../shared/format';
import { payrollForAccounts, payrollSheet } from './payroll-rows';

@Component({
  imports: [MatButtonModule, RupeesPipe, MonthNamePipe],
  selector: 'ks-rentals-payroll',
  templateUrl: './payroll.page.html',
  styleUrl: './payroll.page.css',
})
export class PayrollPage {
  protected readonly ctx = inject(TeamContext);
  private readonly payroll = inject(PayrollRepository);
  private readonly incentives = inject(IncentiveRepository);
  private readonly rentals = inject(RentalsRepository);
  private readonly platform = inject(PlatformRepository);
  private readonly snack = inject(MatSnackBar);

  private readonly data = pageData(
    () => {
      const teamId = this.ctx.teamId();
      return teamId ? { teamId, month: this.ctx.month() } : undefined;
    },
    async ({ teamId, month }) => {
      const [payroll, incentive, summary, locked] = await Promise.all([
        this.payroll.month(teamId, month),
        this.incentives.month(teamId, month),
        this.rentals.monthSummary(teamId, month),
        this.platform.lockedMonths(teamId),
      ]);
      return { payroll, incentive, summary, isLocked: locked.has(month) };
    },
  );
  protected readonly error = this.data.error;
  protected readonly isLoading = this.data.isLoading;
  protected readonly isLocked = computed(() => this.data.value()?.isLocked ?? false);
  protected readonly sheet = computed(() => {
    const loaded = this.data.value();
    if (!loaded?.payroll) return null;
    return payrollSheet(
      loaded.payroll,
      loaded.incentive?.people ?? [],
      loaded.summary?.brokerage ?? 0,
      this.ctx.isAdmin(),
    );
  });

  protected async copyForAccounts(): Promise<void> {
    const sheet = this.sheet();
    if (!sheet) return;
    await navigator.clipboard.writeText(payrollForAccounts(sheet, monthLabel(this.ctx.month())));
    this.snack.open('Copied for Accounts.', undefined, { duration: 2500 });
  }

  protected async lockMonth(): Promise<void> {
    const teamId = this.ctx.teamId();
    if (!teamId) return;
    const problem = await this.platform.lockMonth(teamId, this.ctx.month());
    this.snack.open(problem ?? `${monthLabel(this.ctx.month())} is locked.`, undefined, {
      duration: 3000,
    });
    if (!problem) this.data.reload();
  }
}
