import { Component, computed, effect, inject, PendingTasks, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { financialYearMonths } from '@keystone/rules';
import { firstValueFrom } from 'rxjs';
import { Session } from '../../../core/session';
import { TeamContext } from '../../../core/team-context';
import { FunnelMonth, FunnelRepository, PostingsMonths } from '../../../data/funnel.repository';
import { MonthSummary, RentalsRepository } from '../../../data/rentals.repository';
import { openCounts } from '../../../shared/counts-dialog/counts.dialog';
import { CountPipe, monthLabel, RupeesPipe } from '../../../shared/format';
import { StatTileComponent } from '../../../shared/ui/stat-tile/stat-tile.component';
import { BenchmarksDialog, BenchmarksDialogData } from './benchmarks.dialog';
import { ConversionGridComponent } from './conversion-grid/conversion-grid.component';
import { CoordinatorTableComponent } from './coordinator-table/coordinator-table.component';
import { CountCardsComponent } from './count-cards/count-cards.component';
import { FunnelHistoryComponent } from './funnel-history/funnel-history.component';
import { funnelRow } from './funnel-rows';
import { MonthCompareComponent } from './month-compare/month-compare.component';
import { PostingsBalanceComponent } from './postings-balance/postings-balance.component';
import { SharesDialog, SharesDialogData } from './shares.dialog';
import { viewOfFunnel } from '../rentals-funnel';

/** The Business tab: the team's renter funnel for the chosen month (RNT-FUN-011). */
@Component({
  imports: [
    MatButtonModule,
    CountCardsComponent,
    ConversionGridComponent,
    CoordinatorTableComponent,
    MonthCompareComponent,
    FunnelHistoryComponent,
    PostingsBalanceComponent,
    StatTileComponent,
    RupeesPipe,
    CountPipe,
  ],
  selector: 'ks-rentals-business',
  templateUrl: './business.page.html',
  styleUrl: './business.page.css',
})
export class BusinessPage {
  protected readonly ctx = inject(TeamContext);
  private readonly funnel = inject(FunnelRepository);
  private readonly rentals = inject(RentalsRepository);
  private readonly session = inject(Session);
  private readonly tasks = inject(PendingTasks);
  private readonly dialog = inject(MatDialog);
  private readonly snack = inject(MatSnackBar);

  /** The financial year's months, up to the running month. */
  protected readonly year = signal<FunnelMonth[]>([]);
  protected readonly summary = signal<MonthSummary | null>(null);
  /** The team's postings balance up to the chosen month (RNT-FUN-009). */
  protected readonly postings = signal<PostingsMonths | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly loading = signal(true);
  private readonly reload = signal(0);

  protected readonly current = computed(
    () => this.year().find((m) => m.month === this.ctx.month()) ?? null,
  );
  protected readonly isRunning = computed(() => this.ctx.month() === this.ctx.runningMonth());

  protected readonly view = computed(() => {
    const f = this.current();
    const s = this.summary();
    return f && s ? viewOfFunnel(f, s, this.ctx.runningMonth(), this.ctx.today()) : null;
  });
  protected readonly rows = computed(() => this.year().map(funnelRow));
  protected readonly band = computed<[number, number]>(() => {
    const b = this.current()?.benchmarks;
    return [b?.bandLow ?? 4, b?.bandHigh ?? 6];
  });

  /** Coordinators whose counts this person may enter: admins any; a coordinator their own. */
  protected readonly editable = computed(
    () =>
      new Set(
        (this.current()?.coordinators ?? [])
          .filter((c) => this.ctx.isAdmin() || (this.ctx.canWrite() && c.mine))
          .map((c) => c.rosterId),
      ),
  );
  protected readonly canSplit = computed(
    () =>
      this.ctx.isAdmin() && (this.current()?.coordinators.filter((c) => c.active).length ?? 0) > 1,
  );
  protected readonly label = monthLabel;

  constructor() {
    effect(() => {
      const team = this.ctx.teamId();
      const month = this.ctx.month();
      const run = this.ctx.runningMonth();
      this.reload();
      if (team) void this.tasks.run(() => this.load(team, month, run));
    });
  }

  private async load(team: string, month: string, run: string): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      const fy = this.session.me()?.company?.fyStartMonth ?? 4;
      const keys = financialYearMonths(month, fy, run);
      const [months, summary, postings] = await Promise.all([
        Promise.all(keys.map((k) => this.funnel.month(team, k))),
        this.rentals.monthSummary(team, month),
        this.funnel.postings(team, month),
      ]);
      this.year.set(months.filter((m): m is FunnelMonth => !!m));
      this.summary.set(summary);
      this.postings.set(postings);
    } catch (e) {
      this.error.set(e instanceof Error ? e.message : String(e));
    } finally {
      this.loading.set(false);
    }
  }

  private done(message: string): void {
    this.snack.open(message, undefined, { duration: 2500 });
    this.reload.update((n) => n + 1);
  }

  protected async teamCounts(): Promise<void> {
    const f = this.current();
    const team = this.ctx.teamId();
    if (!f || !team) return;
    const t = f.team;
    const saved = await openCounts(this.dialog, {
      title: `Team counts — ${monthLabel(f.month)}`,
      note: "Visited renters, S&T and offers come from each coordinator's own counts, so they are not typed here. Rented is counted from the deals.",
      fields: [
        { key: 'postings', label: 'Postings', value: t.postings },
        { key: 'leads', label: 'Leads', value: t.leads },
        { key: 'prospects', label: 'Prospects', value: t.prospects },
        { key: 'scheduled', label: 'Visits scheduled', value: t.scheduled },
      ],
      verified: this.ctx.isAdmin() ? t.verified : null,
      save: (v, verified) =>
        this.funnel.saveTeamCounts(team, f.month, {
          postings: v['postings'],
          leads: v['leads'],
          prospects: v['prospects'],
          scheduled: v['scheduled'],
          verified: verified ?? t.verified,
        }),
    });
    if (saved) this.done(`Saved ${monthLabel(f.month)} team counts`);
  }

  protected async coordinatorCounts(rosterId: string): Promise<void> {
    const f = this.current();
    const team = this.ctx.teamId();
    const c = f?.coordinators.find((x) => x.rosterId === rosterId);
    if (!f || !team || !c) return;
    const saved = await openCounts(this.dialog, {
      title: `${c.mine ? 'My counts' : c.name} — ${monthLabel(f.month)}`,
      note: 'Own renters first; agent clients (renters brought by outside agents) are kept apart and never enter depth.',
      fields: [
        { key: 'visited', label: 'Visited renters', value: c.visited },
        { key: 'snt', label: 'S&T showings', value: c.snt },
        { key: 'offers', label: 'Offers', value: c.offers },
        { key: 'agrVisited', label: 'AGR visited', value: c.agrVisited, group: 'Agent clients' },
        { key: 'agrSnt', label: 'AGR S&T', value: c.agrSnt },
        { key: 'agrOffers', label: 'AGR offers', value: c.agrOffers },
      ],
      save: (v) =>
        this.funnel.saveCoordinatorCounts(team, rosterId, f.month, {
          visited: v['visited'],
          snt: v['snt'],
          offers: v['offers'],
          agrVisited: v['agrVisited'],
          agrSnt: v['agrSnt'],
          agrOffers: v['agrOffers'],
        }),
    });
    if (saved)
      this.done(`Saved ${c.mine ? 'your' : c.name + "'s"} counts for ${monthLabel(f.month)}`);
  }

  /** Opening (only while no balance is started, or on the month that starts it) and postings added. */
  protected async postingsBalance(): Promise<void> {
    const p = this.postings();
    const team = this.ctx.teamId();
    const month = this.ctx.month();
    if (!p || !team) return;
    const row = p.months.find((m) => m.month === month);
    const typesOpening = !p.start || p.start === month;
    const note = typesOpening
      ? "Type the opening balance only for the first month you track; every later month opens on the previous month's closing. "
      : `The balance started in ${monthLabel(p.start)}, so ${monthLabel(month)} opens on the previous month's closing. `;
    const saved = await openCounts(this.dialog, {
      title: `Postings balance — ${monthLabel(month)}`,
      note:
        note +
        'Added = postings bought or credited this month. Used is the Postings box of Team counts.',
      fields: [
        ...(typesOpening
          ? [
              {
                key: 'opening',
                label: 'Opening balance',
                value: p.start === month ? (row?.opening ?? null) : null,
              },
            ]
          : []),
        { key: 'added', label: 'Added this month', value: row?.added || null },
      ],
      save: (v) => {
        if (typesOpening && v['opening'] == null)
          return Promise.resolve('Type the opening balance (0 or more).');
        return this.funnel.savePostingsBalance(
          team,
          month,
          typesOpening ? v['opening'] : null,
          v['added'],
        );
      },
    });
    if (saved) this.done(`Saved the postings balance for ${monthLabel(month)}`);
  }

  protected async benchmarks(): Promise<void> {
    const f = this.current();
    const team = this.ctx.teamId();
    if (!f || !team) return;
    const data: BenchmarksDialogData = {
      teamId: team,
      current: f.benchmarks,
      depthGate: f.depthGate,
      months: this.ctx.months(),
      from: f.month,
    };
    const saved = await firstValueFrom(
      this.dialog.open(BenchmarksDialog, { data, width: '600px' }).afterClosed(),
    );
    if (saved) this.done('Saved the benchmarks');
  }

  protected async split(): Promise<void> {
    const v = this.view();
    const team = this.ctx.teamId();
    if (!v || !team) return;
    const data: SharesDialogData = {
      teamId: team,
      months: this.ctx.months(),
      from: this.ctx.month(),
      coordinators: v.coordinators
        .filter((c) => c.active)
        .map((c) => ({ id: c.id, name: c.name, share: c.share })),
    };
    const saved = await firstValueFrom(
      this.dialog.open(SharesDialog, { data, width: '520px' }).afterClosed(),
    );
    if (saved) this.done('Saved the split of the plan');
  }
}
