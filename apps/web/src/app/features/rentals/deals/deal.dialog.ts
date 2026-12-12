import { Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { netOf, parseRupees } from '@keystone/rules';
import {
  Deal,
  DealInput,
  DealType,
  RentalsRepository,
  RosterRow,
} from '../../../data/rentals.repository';
import { RupeesPipe } from '../../../shared/format';

export interface DealDialogData {
  teamId: string;
  deal: Deal | null;
  types: DealType[];
  roster: RosterRow[];
  today: string;
}

/** Add or change a deal (RNT-DEAL-001 to RNT-DEAL-005). The database checks everything again. */
@Component({
  imports: [
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    RupeesPipe,
  ],
  selector: 'ks-deal-dialog',
  templateUrl: './deal.dialog.html',
  styleUrl: './deal.dialog.css',
})
export class DealDialog {
  protected readonly data = inject<DealDialogData>(MAT_DIALOG_DATA);
  private readonly ref = inject(MatDialogRef<DealDialog>);
  private readonly rentals = inject(RentalsRepository);

  private readonly d = this.data.deal;
  protected readonly property = signal(this.d?.property ?? '');
  protected readonly renter = signal(this.d?.renter ?? '');
  protected readonly dealType = signal(this.d?.dealType ?? this.data.types[0]?.name ?? '');
  protected readonly closerId = signal(this.d?.closerId ?? '');
  protected readonly coordinatorId = signal<string | null>(this.d?.coordinatorId ?? null);
  protected readonly grossText = signal(this.d ? String(this.d.gross) : '');
  protected readonly dealDate = signal(this.d?.dealDate ?? this.data.today);
  protected readonly moveIn = signal(this.d?.moveIn ?? '');
  protected readonly collectedOn = signal(this.d?.collectedOn ?? '');
  protected readonly maintenanceDone = signal(this.d?.maintenanceDone ?? '');
  protected readonly paperworkDone = signal(this.d?.paperworkDone ?? '');
  protected readonly zohoRef = signal(this.d?.zohoRef ?? '');
  protected readonly error = signal<string | null>(null);
  protected readonly busy = signal(false);

  protected readonly type = computed(() => this.data.types.find((t) => t.name === this.dealType()));
  protected readonly gross = computed(() =>
    this.type()?.noBrokerage ? 0 : parseRupees(this.grossText() || '0'),
  );
  protected readonly net = computed(() => {
    const g = this.gross();
    const t = this.type();
    return g == null || !t ? null : netOf(g, t.share);
  });

  /** On the roster on the deal date. */
  private onRoster(r: RosterRow): boolean {
    const day = this.dealDate();
    return r.joinedOn <= day && (!r.leftOn || r.leftOn >= day);
  }
  protected readonly closers = computed(() =>
    this.data.roster.filter((r) => this.onRoster(r) && (r.seat !== 'none' || r.canClose)),
  );
  protected readonly coordinators = computed(() =>
    this.data.roster.filter((r) => this.onRoster(r) && r.seat === 'coordinator'),
  );
  /** The coordinator box appears only when two or more coordinators are active in the deal's
   *  month; with one, every deal counts to them (RNT-DEAL-003, RNT-FUN-002). */
  protected readonly showCoordinator = computed(() => {
    const first = `${this.dealDate().slice(0, 7)}-01`;
    const [y, m] = first.split('-').map(Number);
    const last = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
    return (
      this.data.roster.filter(
        (r) => r.seat === 'coordinator' && r.joinedOn <= last && (!r.leftOn || r.leftOn >= first),
      ).length > 1
    );
  });

  protected async save(event: Event): Promise<void> {
    event.preventDefault();
    const problem = this.problem();
    if (problem) {
      this.error.set(problem);
      return;
    }
    const t = this.type()!;
    const input: DealInput = {
      property: this.property(),
      renter: this.renter() || null,
      dealType: t.name,
      closerId: this.closerId(),
      coordinatorId: this.showCoordinator() ? this.coordinatorId() || null : null,
      gross: this.gross()!,
      share: t.share,
      dealDate: this.dealDate(),
      status: this.collectedOn() ? 'collected' : 'open',
      collectedOn: this.collectedOn() || null,
      moveIn: this.moveIn(),
      maintenanceDone: this.maintenanceDone() || null,
      paperworkDone: this.paperworkDone() || null,
      zohoRef: this.zohoRef() || null,
    };
    this.busy.set(true);
    this.error.set(null);
    const error = await this.rentals.saveDeal(this.data.teamId, this.d?.id ?? null, input);
    this.busy.set(false);
    if (error) this.error.set(error);
    else this.ref.close(true);
  }

  /** The same checks the database makes, said before saving. */
  protected problem(): string | null {
    if (!this.property().trim()) return 'Type the property.';
    if (!this.type()) return 'Choose the deal type.';
    if (this.gross() == null) return 'Type the gross brokerage as an amount, like 40,000 or 40k.';
    if (!this.dealDate()) return 'Choose the deal date.';
    if (!this.closers().some((r) => r.id === this.closerId()))
      return 'Choose who closed the deal (on the roster on the deal date).';
    if (!this.moveIn()) return 'Choose the move-in date.';
    if (this.moveIn() < this.dealDate()) return 'The move-in date cannot be before the deal date.';
    if (this.collectedOn() && this.collectedOn() > this.data.today)
      return 'The collected date cannot be in the future.';
    return null;
  }
}
