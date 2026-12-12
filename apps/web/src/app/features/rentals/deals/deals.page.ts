import { Component, computed, effect, inject, PendingTasks, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatCardModule } from '@angular/material/card';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { isDelayed } from '@keystone/rules';
import { firstValueFrom } from 'rxjs';
import { TeamContext } from '../../../core/team-context';
import { Deal, DealType, RentalsRepository, RosterRow } from '../../../data/rentals.repository';
import { confirmAction } from '../../../shared/confirm/confirm.dialog';
import { DayPipe, MonthNamePipe, RupeesPipe } from '../../../shared/format';
import { StatTileComponent } from '../../../shared/ui/stat-tile/stat-tile.component';
import { DealDialog, DealDialogData } from './deal.dialog';

type Filter = 'all' | 'open' | 'collected' | 'delayed';

/** The Deals tab: the month's deals and Open deals carried from earlier months (RNT-DEAL-006, RNT-DEAL-008). */
@Component({
  imports: [
    MatCardModule,
    MatTableModule,
    MatButtonModule,
    MatButtonToggleModule,
    MatTooltipModule,
    RupeesPipe,
    DayPipe,
    MonthNamePipe,
    StatTileComponent,
  ],
  selector: 'ks-rentals-deals',
  templateUrl: './deals.page.html',
  styleUrl: './deals.page.css',
})
export class DealsPage {
  protected readonly ctx = inject(TeamContext);
  private readonly tasks = inject(PendingTasks);
  private readonly rentals = inject(RentalsRepository);
  private readonly dialog = inject(MatDialog);
  private readonly snack = inject(MatSnackBar);

  protected readonly monthDeals = signal<Deal[]>([]);
  protected readonly carried = signal<Deal[]>([]);
  protected readonly roster = signal<RosterRow[]>([]);
  protected readonly types = signal<DealType[]>([]);
  protected readonly readyDays = signal(3);
  protected readonly filter = signal<Filter>('all');
  protected readonly error = signal<string | null>(null);
  protected readonly loading = signal(true);

  protected readonly columns = computed(() => [
    'dealDate',
    'property',
    'type',
    'closer',
    'gross',
    'net',
    'moveIn',
    'status',
    ...(this.ctx.canWrite() ? ['actions'] : []),
  ]);
  private readonly names = computed(() => new Map(this.roster().map((r) => [r.id, r.name])));

  protected readonly totals = computed(() => {
    const d = this.monthDeals();
    const net = d.reduce((t, x) => t + x.net, 0);
    const collected = d.filter((x) => x.status === 'collected').reduce((t, x) => t + x.net, 0);
    return {
      count: d.length,
      net,
      collected,
      open: net - collected,
      delayed: d.filter((x) => this.delayed(x)).length,
    };
  });
  protected readonly shown = computed(() => {
    const f = this.filter();
    return this.monthDeals().filter(
      (d) => f === 'all' || (f === 'delayed' ? this.delayed(d) : d.status === f),
    );
  });

  constructor() {
    effect(() => {
      const team = this.ctx.teamId();
      const month = this.ctx.month();
      if (team) void this.tasks.run(() => this.load(team, month));
    });
  }

  protected nameOf(id: string | null): string {
    return id ? (this.names().get(id) ?? '—') : '—';
  }

  protected delayed(d: Deal): boolean {
    return isDelayed(d, this.ctx.today(), this.readyDays());
  }

  protected async open(deal: Deal | null): Promise<void> {
    const team = this.ctx.teamId();
    if (!team) return;
    const data: DealDialogData = {
      teamId: team,
      deal,
      types: this.types(),
      roster: this.roster(),
      today: this.ctx.today(),
    };
    const saved = await firstValueFrom(
      this.dialog.open(DealDialog, { data, autoFocus: 'first-tabbable' }).afterClosed(),
    );
    if (saved) {
      this.snack.open(deal ? 'Deal changed.' : 'Deal added.', undefined, { duration: 2500 });
      await this.load(team, this.ctx.month());
    }
  }

  protected async remove(deal: Deal): Promise<void> {
    const sure = await confirmAction(this.dialog, {
      title: 'Delete this deal?',
      message: `${deal.property} — it moves to the Deleted list, and an admin can bring it back.`,
      confirm: 'Delete',
    });
    if (!sure) return;
    const error = await this.rentals.deleteDeal(deal.id);
    this.snack.open(error ?? 'Deal deleted.', undefined, { duration: 3000 });
    if (!error) await this.load(this.ctx.teamId()!, this.ctx.month());
  }

  private async load(team: string, month: string): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      const [deals, roster, types, ready] = await Promise.all([
        this.rentals.deals(team, month),
        this.rentals.roster(team),
        this.rentals.dealTypes(team, month),
        this.rentals.readyDays(team, month),
      ]);
      this.monthDeals.set(deals.month);
      this.carried.set(deals.carried);
      this.roster.set(roster);
      this.types.set(types);
      this.readyDays.set(ready);
    } catch (e) {
      this.error.set(e instanceof Error ? e.message : String(e));
    } finally {
      this.loading.set(false);
    }
  }
}
