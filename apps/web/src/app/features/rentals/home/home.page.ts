import { Component, computed, effect, inject, PendingTasks, signal } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import {
  countLevels,
  financialYearMonths,
  rupeesShort,
  stillNeeded,
  Weekday,
  yearView,
  ZONE_LABEL,
} from '@keystone/rules';
import { Session } from '../../../core/session';
import { TeamContext } from '../../../core/team-context';
import { FunnelMonth, FunnelRepository } from '../../../data/funnel.repository';
import {
  IncentiveMonth,
  IncentivePerson,
  IncentiveRepository,
} from '../../../data/incentive.repository';
import { openCounts } from '../../../shared/counts-dialog/counts.dialog';
import { Deal, MonthSummary, RentalsRepository, RosterRow } from '../../../data/rentals.repository';
import { monthLabel, RupeesPipe } from '../../../shared/format';
import {
  TillDateCardComponent,
  TillDateFigures,
} from '../../../shared/ui/till-date-card/till-date-card.component';
import { StatTileComponent } from '../../../shared/ui/stat-tile/stat-tile.component';
import { DealMixComponent } from './deal-mix/deal-mix.component';
import { MonthTableComponent } from './month-table/month-table.component';
import { TeamChartsComponent } from './team-charts/team-charts.component';
import { CoordinatorCardsComponent } from './coordinator-cards/coordinator-cards.component';
import { viewOfFunnel } from '../rentals-funnel';
import { MyIncentiveComponent } from './my-incentive/my-incentive.component';
import { WhereStandsComponent } from './where-stands/where-stands.component';

interface Tile {
  label: string;
  value: string;
  detail: string;
  tone: 'pos' | 'neg' | '';
  zone?: boolean;
}

/** Rentals Home, laid out like the old app's Home: My incentive and Where X stands for those in a
 *  pay seat (specs 16, 17), then the team view (RNT-TGT-001 to RNT-TGT-007): the till-date card, the tiles, the coordinator cards, the two charts, the month table and the deal mix. */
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
  private readonly funnelRepo = inject(FunnelRepository);
  private readonly session = inject(Session);
  private readonly tasks = inject(PendingTasks);
  private readonly incentiveRepo = inject(IncentiveRepository);
  private readonly dialog = inject(MatDialog);

  /** The twelve months of the chosen month's financial year. */
  protected readonly year = signal<MonthSummary[]>([]);
  protected readonly budgets = signal<Map<string, number> | null>(null);
  protected readonly deals = signal<Deal[]>([]);
  /** The chosen month's funnel; null for those who may not see it (executives). */
  protected readonly funnel = signal<FunnelMonth | null>(null);
  protected readonly roster = signal<RosterRow[]>([]);
  /** The month's incentive inputs and closers' figures for the people the viewer may see. */
  protected readonly incentive = signal<IncentiveMonth | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly loading = signal(true);

  protected readonly summary = computed(
    () => this.year().find((m) => m.month.slice(0, 10) === this.ctx.month()) ?? null,
  );
  /** Months up to here have brokerage (the running month included). */
  protected readonly upTo = computed(() => this.ctx.runningMonth());

  protected readonly view = computed(() => {
    const ms = this.year();
    const s = this.summary();
    if (!ms.length || !s) return null;
    return yearView(
      ms.map((m) => ({
        month: m.month.slice(0, 10),
        brokerage: m.month.slice(0, 10) <= this.upTo() ? m.brokerage : 0,
        target: m.target,
        hasData: m.brokerage > 0 || m.rented > 0,
      })),
      this.ctx.month(),
      this.ctx.today(),
      s.weeklyOff as Weekday[],
    );
  });

  protected readonly tillDate = computed<TillDateFigures | null>(() => {
    const v = this.view();
    if (!v) return null;
    const ms = this.year();
    return {
      month: v.month,
      tillDate: {
        target: v.tillDate.target,
        done: v.tillDate.done,
        runningToDate: v.tillDate.runningToDate,
        fromLabel: monthLabel(ms[0].month),
        toLabel: monthLabel(this.ctx.month()),
        prevLabel: monthLabel(ms[Math.max(0, v.chosen - 1)].month),
      },
    };
  });

  protected readonly funnelView = computed(() => {
    const f = this.funnel();
    const s = this.summary();
    return f && s ? viewOfFunnel(f, s, this.ctx.runningMonth(), this.ctx.today()) : null;
  });
  /** Who is only a coordinator here: they see only their own card, no team card and no
   *  unassigned flag (old app scBoardHtml); admins and managers see every card. */
  protected readonly onlyCoordinator = computed(
    () =>
      this.ctx.roles().has('coordinator') &&
      !this.ctx.isAdmin() &&
      !this.ctx.roles().has('manager'),
  );
  protected readonly cardIds = computed(() =>
    (this.funnelView()?.coordinators ?? [])
      .filter((c) => (c.active || c.hasCounts) && (!this.onlyCoordinator() || c.mine))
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

  protected readonly tiles = computed<Tile[]>(() => {
    const s = this.summary();
    const v = this.view();
    if (!s || !v) return [];
    const RL = rupeesShort;
    const m = monthLabel(s.month);
    const need = stillNeeded(s.target, s.brokerage, s.planningNetPerDeal);
    const gap = s.brokerage - v.month.target;
    const tiles: Tile[] = [
      {
        label: `${m} deal-done brokerage`,
        value: RL(s.brokerage),
        detail: `vs target ${RL(s.target)} · ${s.target ? Math.round((s.brokerage / s.target) * 100) + '%' : '—'}`,
        tone: s.brokerage >= s.target ? 'pos' : '',
      },
      {
        label: 'Pod zone',
        value: s.zone ? ZONE_LABEL[s.zone] : '—',
        detail: this.funnelView()?.team.gate.text ?? '',
        tone: '',
        zone: true,
      },
      v.isRunning
        ? {
            label: 'MTD pace',
            value: RL(gap),
            detail: `${RL(s.target)} for the month · expected by working day ${v.month.workingDone} of ${v.month.workingTotal}`,
            tone: gap >= 0 ? 'pos' : 'neg',
          }
        : {
            label: 'Month variance',
            value: RL(gap),
            detail: 'actual − target',
            tone: gap >= 0 ? 'pos' : 'neg',
          },
      {
        label: 'Still needed this month',
        value: RL(need.amount),
        detail: `≈ ${need.deals} deals at ${RL(s.planningNetPerDeal)}${v.isRunning ? ` · ${v.month.workingTotal - v.month.workingDone} working days left` : ''}`,
        tone: '',
      },
      {
        label: 'YTD vs target (closed months)',
        value: RL(v.closed.brokerage - v.closed.target),
        detail: `${RL(v.closed.brokerage)} of ${RL(v.closed.target)} through ${v.closed.through ? monthLabel(v.closed.through) : '—'}`,
        tone: v.closed.brokerage >= v.closed.target ? 'pos' : 'neg',
      },
      {
        label: 'Required run-rate',
        value: `${RL(v.requiredRunRate)}/mo`,
        detail: `for ${v.remaining} months to reach FY ${RL(v.fyTarget)} · current ${RL(v.runRate)}/mo (avg of last ${v.runRateMonths} reported)`,
        tone: v.requiredRunRate > v.runRate ? 'neg' : 'pos',
      },
    ];
    const b = this.budgets();
    if (b) {
      const budget = b.get(this.ctx.month()) ?? 0;
      const closedKeys = this.year()
        .map((x) => x.month.slice(0, 10))
        .filter((k) => k < this.upTo());
      const ytdB = closedKeys.reduce((t, k) => t + (b.get(k) ?? 0), 0);
      const ytdA = this.year()
        .filter((x) => x.month.slice(0, 10) < this.upTo())
        .reduce((t, x) => t + x.brokerage, 0);
      const fyB = this.year().reduce((t, x) => t + (b.get(x.month.slice(0, 10)) ?? 0), 0);
      tiles.push({
        label: 'vs finance budget',
        value: RL(s.brokerage - budget),
        detail: `${m} budget ${RL(budget)} · YTD ${RL(ytdA - ytdB)} vs ${RL(ytdB)}`,
        tone: s.brokerage >= budget ? 'pos' : 'neg',
      });
      tiles.push({
        label: 'FY landing at current run-rate',
        value: RL(v.fyLanding),
        detail: `FY target ${RL(v.fyTarget)} · FY budget ${RL(fyB)} → ${RL(v.fyLanding - fyB)}`,
        tone: v.fyLanding >= fyB ? 'pos' : 'neg',
      });
    } else {
      tiles.push({
        label: 'FY landing at current run-rate',
        value: RL(v.fyLanding),
        detail: `FY target ${RL(v.fyTarget)} · ${RL(v.fyLanding - v.fyTarget)} vs target`,
        tone: v.fyLanding >= v.fyTarget ? 'pos' : 'neg',
      });
    }
    return tiles;
  });

  protected readonly cumNote = computed(() => {
    const v = this.view();
    return v
      ? `FY target ${rupeesShort(v.fyTarget)} · gap at ${v.closed.through ? monthLabel(v.closed.through) : '—'}: ${rupeesShort(v.closed.brokerage - v.closed.target)}`
      : '';
  });

  constructor() {
    effect(() => {
      const team = this.ctx.teamId();
      const month = this.ctx.month();
      const admin = this.ctx.isAdmin();
      if (team) void this.tasks.run(() => this.load(team, month, admin));
    });
  }

  /** A closer's own day-end counts (RNT-FUN-010; old app ccForm). */
  protected async enterCounts(p: IncentivePerson): Promise<void> {
    const team = this.ctx.teamId();
    const month = this.ctx.month();
    if (!team) return;
    const c = p.counts;
    const saved = await openCounts(this.dialog, {
      title: `Counts — ${p.name} — ${monthLabel(month)}`,
      note: 'Visits, offers and show & tells are the totals for the month so far; active offers and hot prospects are where things stand today. Numbers only: no property or client names.',
      fields: [
        {
          key: 'visited',
          label: 'Visits done (renters who visited, month so far)',
          value: c?.visited ?? null,
        },
        { key: 'offers', label: 'Offers sent (month so far)', value: c?.offers ?? null },
        { key: 'snt', label: 'Show & tells done (month so far)', value: c?.snt ?? null },
        { key: 'active_offers', label: 'Active offers right now', value: c?.active_offers ?? null },
        { key: 'hot_prospects', label: 'Hot prospects right now', value: c?.hot_prospects ?? null },
      ],
      save: async (v) => {
        if (v['snt'] && !v['visited']) return 'Show & tells need at least one visit.';
        return this.incentiveRepo.saveCloserCounts(team, p.rosterId, month, {
          visited: v['visited'],
          snt: v['snt'],
          offers: v['offers'],
          active_offers: v['active_offers'],
          hot_prospects: v['hot_prospects'],
        });
      },
    });
    if (saved) await this.reloadIncentive(team, month);
  }

  /** A coordinator's monthly target x from the chosen month on (admins; CFG-005, D-017). */
  protected async setX(p: IncentivePerson): Promise<void> {
    const team = this.ctx.teamId();
    const month = this.ctx.month();
    if (!team) return;
    const saved = await openCounts(this.dialog, {
      title: `Target x — ${p.name} — from ${monthLabel(month)}`,
      note: 'Points for the month. It carries forward to later months until changed, and is prorated for a part month on the roster.',
      fields: [{ key: 'x', label: 'Monthly target x (points)', value: p.x }],
      save: async (v) =>
        v['x'] === null
          ? 'Type the target, for example 12.'
          : this.incentiveRepo.saveCoordinatorTarget(team, p.rosterId, month, v['x']),
    });
    if (saved) await this.reloadIncentive(team, month);
  }

  private async reloadIncentive(team: string, month: string): Promise<void> {
    try {
      this.incentive.set(await this.incentiveRepo.month(team, month));
    } catch (e) {
      this.error.set(e instanceof Error ? e.message : String(e));
    }
  }

  protected zoneClass(t: Tile): string {
    return t.zone ? `zone-${this.summary()?.zone ?? ''}` : '';
  }

  private async load(team: string, month: string, admin: boolean): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      const fy = this.session.me()?.company?.fyStartMonth ?? 4;
      const keys = financialYearMonths(month, fy, '9999-12-01');
      const [year, budgets, deals, funnel, roster, incentive] = await Promise.all([
        Promise.all(keys.map((k) => this.rentals.monthSummary(team, k))),
        admin ? this.rentals.budgets(team) : Promise.resolve(null),
        this.ctx.canSeeDeals()
          ? this.rentals.deals(team, month).then((d) => d.month)
          : Promise.resolve([]),
        this.ctx.canSeeDeals() ? this.funnelRepo.month(team, month) : Promise.resolve(null),
        this.ctx.canSeeDeals() ? this.rentals.roster(team) : Promise.resolve([]),
        this.incentiveRepo.month(team, month),
      ]);
      this.year.set(year.filter((s): s is MonthSummary => !!s));
      this.budgets.set(budgets);
      this.deals.set(deals);
      this.funnel.set(funnel);
      this.roster.set(roster);
      this.incentive.set(incentive);
    } catch (e) {
      this.error.set(e instanceof Error ? e.message : String(e));
    } finally {
      this.loading.set(false);
    }
  }
}
