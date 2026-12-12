import { Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatCardModule } from '@angular/material/card';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { dealTotals, isDelayed } from '@keystone/rules';
import { firstValueFrom } from 'rxjs';
import { pageData } from '../../../core/page-data';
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
  private readonly rentals = inject(RentalsRepository);
  private readonly dialog = inject(MatDialog);
  private readonly snack = inject(MatSnackBar);

  private readonly data = pageData(
    () => {
      const teamId = this.ctx.teamId();
      return teamId ? { teamId, month: this.ctx.month() } : undefined;
    },
    ({ teamId, month }) => this.load(teamId, month),
  );
  protected readonly error = this.data.error;
  protected readonly isLoading = this.data.isLoading;
  protected readonly monthDeals = computed(() => this.data.value()?.monthDeals ?? []);
  protected readonly carried = computed(() => this.data.value()?.carried ?? []);
  protected readonly roster = computed(() => this.data.value()?.roster ?? []);
  private readonly types = computed(() => this.data.value()?.types ?? []);
  private readonly readyDays = computed(() => this.data.value()?.readyDays ?? 3);
  protected readonly filter = signal<Filter>('all');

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

  protected readonly totals = computed(() =>
    dealTotals(this.monthDeals(), this.ctx.today(), this.readyDays()),
  );
  protected readonly shown = computed(() => {
    const f = this.filter();
    return this.monthDeals().filter(
      (d) => f === 'all' || (f === 'delayed' ? this.delayed(d) : d.status === f),
    );
  });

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
      this.data.reload();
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
    if (!error) this.data.reload();
  }

  private async load(teamId: string, month: string) {
    const [deals, roster, types, readyDays] = await Promise.all([
      this.rentals.deals(teamId, month),
      this.rentals.roster(teamId),
      this.rentals.dealTypes(teamId, month),
      this.rentals.readyDays(teamId, month),
    ]);
    return { monthDeals: deals.month, carried: deals.carried, roster, types, readyDays };
  }
}
