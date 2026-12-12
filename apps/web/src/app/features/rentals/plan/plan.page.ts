/**
 * The Plan tab (RNT-OV-006): the months (targets, budget, history, lock), the roster and the
 * team settings. Admins change them; managers read (RNT-OV-007).
 */
import { Component, computed, inject } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { financialYearMonths } from '@keystone/rules';
import { pageData } from '../../../core/page-data';
import { Session } from '../../../core/session';
import { TeamContext } from '../../../core/team-context';
import { PlanRepository } from '../../../data/plan.repository';
import { PlatformRepository } from '../../../data/platform.repository';
import { MonthSummary, RentalsRepository, RosterRow } from '../../../data/rentals.repository';
import { monthLabel } from '../../../shared/format';
import { MonthsCardComponent, PlanMonthRow } from './months-card/months-card.component';
import { openMonthForm, openTeamSettingsForm, openUnlockForm } from './month-forms';
import { openPayForm, openRosterForm } from './roster-forms';
import { planMonthRows, rosterCardRows } from './plan-rows';
import { RosterCardComponent } from './roster-card/roster-card.component';
import { SettingsCardComponent } from './settings-card/settings-card.component';

@Component({
  imports: [MonthsCardComponent, RosterCardComponent, SettingsCardComponent],
  selector: 'ks-rentals-plan',
  templateUrl: './plan.page.html',
})
export class PlanPage {
  protected readonly ctx = inject(TeamContext);
  private readonly rentals = inject(RentalsRepository);
  private readonly plan = inject(PlanRepository);
  private readonly platform = inject(PlatformRepository);
  private readonly session = inject(Session);
  private readonly dialog = inject(MatDialog);
  private readonly snack = inject(MatSnackBar);

  private readonly data = pageData(
    () => {
      const teamId = this.ctx.teamId();
      if (!teamId) return undefined;
      return { teamId, month: this.ctx.month(), isAdmin: this.ctx.isAdmin() };
    },
    ({ teamId, month, isAdmin }) => this.load(teamId, month, isAdmin),
  );
  protected readonly error = this.data.error;
  protected readonly isLoading = this.data.isLoading;
  protected readonly settings = computed(() => this.data.value()?.settings ?? null);

  protected readonly monthRows = computed(() => {
    const loaded = this.data.value();
    if (!loaded) return [];
    return planMonthRows(
      loaded.summaries,
      loaded.planMonths,
      loaded.budgetByMonth,
      loaded.lockedMonths,
      loaded.settings.dealLoggingStart,
    );
  });
  protected readonly rosterRows = computed(() => {
    const loaded = this.data.value();
    return loaded ? rosterCardRows(loaded.roster, loaded.members, this.ctx.month()) : [];
  });
  protected readonly seesPay = computed(() =>
    (this.data.value()?.roster ?? []).some((row) => row.pay.length > 0),
  );

  protected async editMonth(row: PlanMonthRow): Promise<void> {
    const teamId = this.ctx.teamId();
    const loaded = this.data.value();
    if (!teamId || !loaded) return;
    const typed = loaded.planMonths.find((m) => m.month === row.month) ?? {
      month: row.month,
      targetOverride: null,
      historyBrokerage: null,
      historyRented: null,
    };
    const saved = await openMonthForm(
      this.dialog,
      this.plan,
      teamId,
      typed,
      row.budget,
      row.isBeforeLogging,
    );
    if (saved) this.done(`Saved ${monthLabel(row.month)}`);
  }

  protected async lockMonth(row: PlanMonthRow): Promise<void> {
    const teamId = this.ctx.teamId();
    if (!teamId) return;
    const problem = await this.platform.lockMonth(teamId, row.month);
    this.done(problem ?? `${monthLabel(row.month)} is locked`, !problem);
  }

  protected async unlockMonth(row: PlanMonthRow): Promise<void> {
    const teamId = this.ctx.teamId();
    if (!teamId) return;
    const saved = await openUnlockForm(
      this.dialog,
      (reason) => this.platform.unlockMonth(teamId, row.month, reason),
      row.month,
    );
    if (saved) this.done(`${monthLabel(row.month)} is unlocked`);
  }

  protected async addPerson(): Promise<void> {
    await this.openRoster(null);
  }

  protected async changePerson(row: RosterRow): Promise<void> {
    await this.openRoster(row);
  }

  protected async changePay(row: RosterRow): Promise<void> {
    const teamId = this.ctx.teamId();
    if (!teamId) return;
    const month = this.ctx.month();
    if (await openPayForm(this.dialog, this.plan, teamId, row, month)) {
      this.done(`Saved ${row.name}'s pay from ${monthLabel(month)}`);
    }
  }

  protected async editSettings(): Promise<void> {
    const teamId = this.ctx.teamId();
    const current = this.settings();
    if (!teamId || !current) return;
    const month = this.ctx.month();
    if (await openTeamSettingsForm(this.dialog, this.plan, teamId, month, current)) {
      this.done(`Saved the team settings from ${monthLabel(month)}`);
    }
  }

  private async openRoster(row: RosterRow | null): Promise<void> {
    const teamId = this.ctx.teamId();
    const loaded = this.data.value();
    if (!teamId || !loaded) return;
    const saved = await openRosterForm(
      this.dialog,
      this.plan,
      teamId,
      row,
      loaded.members,
      this.ctx.today(),
    );
    if (saved) this.done(row ? `Saved ${row.name}` : 'Added to the roster');
  }

  private done(message: string, reload = true): void {
    this.snack.open(message, undefined, { duration: 3000 });
    if (reload) this.data.reload();
  }

  private async load(teamId: string, month: string, isAdmin: boolean) {
    const fyStartMonth = this.session.me()?.company?.fyStartMonth ?? 4;
    const yearMonths = financialYearMonths(month, fyStartMonth, '9999-12-01');
    const [summaries, planMonths, budgetByMonth, lockedMonths, roster, members, settings] =
      await Promise.all([
        Promise.all(yearMonths.map((m) => this.rentals.monthSummary(teamId, m))),
        this.plan.months(teamId),
        isAdmin ? this.rentals.budgets(teamId) : null,
        this.platform.lockedMonths(teamId),
        this.rentals.roster(teamId),
        isAdmin ? this.platform.members(teamId) : [],
        this.plan.teamSettings(teamId, month),
      ]);
    return {
      summaries: summaries.filter((s): s is MonthSummary => !!s),
      planMonths,
      budgetByMonth,
      lockedMonths,
      roster,
      members,
      settings,
    };
  }
}
