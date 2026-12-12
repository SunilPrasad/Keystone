import { Component, computed, inject } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { countLevels, financialYearMonths, rupeesShort, Weekday, yearView } from '@keystone/rules';
import { pageData } from '../../../core/page-data';
import { Session } from '../../../core/session';
import { TeamContext } from '../../../core/team-context';
import { FunnelMonth, FunnelRepository } from '../../../data/funnel.repository';
import {
  IncentiveMonth,
  IncentivePerson,
  IncentiveRepository,
} from '../../../data/incentive.repository';
import { Deal, MonthSummary, RentalsRepository, RosterRow } from '../../../data/rentals.repository';
import { monthLabel, RupeesPipe } from '../../../shared/format';
import { StatTileComponent } from '../../../shared/ui/stat-tile/stat-tile.component';
import {
  TillDateCardComponent,
  TillDateFigures,
} from '../../../shared/ui/till-date-card/till-date-card.component';
import { viewOfFunnel } from '../rentals-funnel';
import { CoordinatorCardsComponent } from './coordinator-cards/coordinator-cards.component';
import { DealMixComponent } from './deal-mix/deal-mix.component';
import { openCloserCounts, openTargetX } from './home-forms';
import { MonthTableComponent } from './month-table/month-table.component';
import { MyIncentiveComponent } from './my-incentive/my-incentive.component';
import { LoadedMonth } from '../closer-year/closer-figures';
import { TeamChartsComponent } from './team-charts/team-charts.component';
import { TeamTile, teamTiles } from './team-tiles';
import { WhereStandsComponent } from './where-stands/where-stands.component';
import { depthGateText } from '../depth-words';

/** Everything Home shows for one team and month, loaded together. */
interface HomeData {
  /** The months of the chosen month's financial year. */
  year: MonthSummary[];
  /** Finance budget by month; null for those who may not see it. */
  budgetByMonth: Map<string, number> | null;
  deals: Deal[];
  /** The month's funnel; null for those who may not see it (executives). */
  funnel: FunnelMonth | null;
  roster: RosterRow[];
  /** Incentive figures for the people the viewer may see (specs 16, 17). */
  incentive: IncentiveMonth | null;
  /** The same for every month of the year, for "needed per month" and the graph (spec 17). */
  incentiveYear: LoadedMonth[];
}

/**
 * Rentals Home, laid out like the old app's Home: "My incentive" and "Where X stands" for those
 * in a pay seat (specs 16, 17), then the team view (RNT-TGT-001 to RNT-TGT-007): the till-date
 * card, the tiles, the coordinator cards, the two charts, the month table and the deal mix.
 */
@Component({
  imports: [
    TillDateCardComponent,
    StatTileComponent,
    TeamChartsComponent,
    MonthTableComponent,
    DealMixComponent,
    CoordinatorCardsComponent,
    MyIncentiveComponent,
    WhereStandsComponent,
    RupeesPipe,
  ],
  selector: 'ks-rentals-home',
  templateUrl: './home.page.html',
  styleUrl: './home.page.css',
})
export class HomePage {
  protected readonly ctx = inject(TeamContext);
  private readonly rentals = inject(RentalsRepository);
  private readonly funnels = inject(FunnelRepository);
  private readonly incentives = inject(IncentiveRepository);
  private readonly session = inject(Session);
  private readonly dialog = inject(MatDialog);

  private readonly data = pageData(
    () => {
      const teamId = this.ctx.teamId();
      if (!teamId) return undefined;
      return {
        teamId,
        month: this.ctx.month(),
        isAdmin: this.ctx.isAdmin(),
        canSeeDeals: this.ctx.canSeeDeals(),
      };
    },
    (key) => this.load(key.teamId, key.month, key.isAdmin, key.canSeeDeals),
  );
  protected readonly error = this.data.error;
  protected readonly isLoading = this.data.isLoading;

  protected readonly year = computed(() => this.data.value()?.year ?? []);
  protected readonly budgets = computed(() => this.data.value()?.budgetByMonth ?? null);
  protected readonly deals = computed(() => this.data.value()?.deals ?? []);
  protected readonly incentive = computed(() => this.data.value()?.incentive ?? null);
  protected readonly incentiveYear = computed(() => this.data.value()?.incentiveYear ?? []);
  private readonly funnel = computed(() => this.data.value()?.funnel ?? null);
  private readonly roster = computed(() => this.data.value()?.roster ?? []);

  protected readonly summary = computed(
    () => this.year().find((m) => m.month === this.ctx.month()) ?? null,
  );
  protected readonly isRunningMonth = computed(() => this.ctx.month() === this.ctx.runningMonth());
  /** Months up to here have brokerage (the running month included). */
  protected readonly upTo = computed(() => this.ctx.runningMonth());

  protected readonly view = computed(() => {
    const summary = this.summary();
    if (!this.year().length || !summary) return null;
    return yearView(
      this.year().map((m) => ({
        month: m.month,
        brokerage: m.month <= this.upTo() ? m.brokerage : 0,
        target: m.target,
        hasData: m.brokerage > 0 || m.rented > 0,
      })),
      this.ctx.month(),
      this.ctx.today(),
      summary.weeklyOff as Weekday[],
    );
  });

  protected readonly tillDate = computed<TillDateFigures | null>(() => {
    const view = this.view();
    if (!view) return null;
    const months = this.year();
    return {
      month: view.month,
      tillDate: {
        target: view.tillDate.target,
        done: view.tillDate.done,
        runningToDate: view.tillDate.runningToDate,
        fromLabel: monthLabel(months[0].month),
        toLabel: monthLabel(this.ctx.month()),
        prevLabel: monthLabel(months[Math.max(0, view.chosen - 1)].month),
      },
    };
  });

  protected readonly funnelView = computed(() => {
    const funnel = this.funnel();
    const summary = this.summary();
    return funnel && summary
      ? viewOfFunnel(funnel, summary, this.ctx.runningMonth(), this.ctx.today())
      : null;
  });

  protected readonly tiles = computed<TeamTile[]>(() => {
    const summary = this.summary();
    const view = this.view();
    if (!summary || !view) return [];
    const gate = this.funnelView()?.team.gate;
    return teamTiles({
      summary,
      yearView: view,
      months: this.year(),
      budgetByMonth: this.budgets(),
      runningMonth: this.upTo(),
      depthText: gate ? depthGateText(gate) : '',
    });
  });

  protected readonly cumulativeNote = computed(() => {
    const view = this.view();
    if (!view) return '';
    const through = view.closed.through ? monthLabel(view.closed.through) : '—';
    const gap = rupeesShort(view.closed.brokerage - view.closed.target);
    return `FY target ${rupeesShort(view.fyTarget)} · gap at ${through}: ${gap}`;
  });

  /** Only a coordinator here: they see their own card, with no team card and no unassigned
   *  flag (old app scBoardHtml); admins and managers see every card. */
  protected readonly isOnlyCoordinator = computed(
    () =>
      this.ctx.roles().has('coordinator') &&
      !this.ctx.isAdmin() &&
      !this.ctx.roles().has('manager'),
  );
  protected readonly coordinatorCardIds = computed(() =>
    (this.funnelView()?.coordinators ?? [])
      .filter((c) => (c.active || c.hasCounts) && (!this.isOnlyCoordinator() || c.mine))
      .map((c) => c.id),
  );
  protected readonly rosterDates = computed(
    () => new Map(this.roster().map((r) => [r.id, { joinedOn: r.joinedOn, leftOn: r.leftOn }])),
  );

  /** The closers (managers and Sales Executives) for "Where X stands". */
  protected readonly closers = computed(() =>
    (this.incentive()?.people ?? []).filter((p) => p.seat !== 'coordinator'),
  );

  /** Coordinators' prorated target x, for the Points chip on their cards. */
  protected readonly coordinatorTargets = computed(
    () =>
      new Map(
        (this.incentive()?.people ?? [])
          .filter((p) => p.seat === 'coordinator' && p.x && p.countPlan)
          .map((p) => [p.rosterId, countLevels(p.x!, p.share, p.countPlan!).x]),
      ),
  );

  protected zoneClass(tile: TeamTile): string {
    return tile.isZone ? `zone-${this.summary()?.zone ?? ''}` : '';
  }

  protected async enterCounts(person: IncentivePerson): Promise<void> {
    const teamId = this.ctx.teamId();
    if (!teamId) return;
    const month = this.ctx.month();
    if (await openCloserCounts(this.dialog, this.incentives, teamId, month, person)) {
      this.data.reload();
    }
  }

  protected async setTargetX(person: IncentivePerson): Promise<void> {
    const teamId = this.ctx.teamId();
    if (!teamId) return;
    const month = this.ctx.month();
    if (await openTargetX(this.dialog, this.incentives, teamId, month, person)) {
      this.data.reload();
    }
  }

  private async load(
    teamId: string,
    month: string,
    isAdmin: boolean,
    canSeeDeals: boolean,
  ): Promise<HomeData> {
    const fyStartMonth = this.session.me()?.company?.fyStartMonth ?? 4;
    const yearMonths = financialYearMonths(month, fyStartMonth, '9999-12-01');
    const [year, budgetByMonth, deals, funnel, roster, incentiveYear] = await Promise.all([
      Promise.all(yearMonths.map((m) => this.rentals.monthSummary(teamId, m))),
      isAdmin ? this.rentals.budgets(teamId) : null,
      // Everyone loads the deals they may read: an executive gets their own (for Money).
      this.rentals.deals(teamId, month).then((d) => d.month),
      canSeeDeals ? this.funnels.month(teamId, month) : null,
      canSeeDeals ? this.rentals.roster(teamId) : [],
      Promise.all(yearMonths.map((m) => this.incentives.month(teamId, m))),
    ]);
    return {
      year: year.filter((s): s is MonthSummary => !!s),
      budgetByMonth,
      deals,
      funnel,
      roster,
      incentive: incentiveYear[yearMonths.indexOf(month)] ?? null,
      incentiveYear: yearMonths.map((m, index) => ({
        month: m,
        incentive: incentiveYear[index],
        deals: null,
      })),
    };
  }
}
