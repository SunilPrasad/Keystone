import { Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { sharesAddUp } from '@keystone/rules';
import { FunnelRepository } from '../../../data/funnel.repository';
import { MonthNamePipe } from '../../../shared/format';

export interface SharesDialogData {
  teamId: string;
  coordinators: { id: string; name: string; share: number }[];
  months: string[];
  from: string;
}

/** Each coordinator's share of the plan, from a month on (RNT-FUN-005). */
@Component({
  imports: [MatDialogModule, MatFormFieldModule, MatInputModule, MatButtonModule, MonthNamePipe],
  selector: 'ks-shares-dialog',
  templateUrl: './shares.dialog.html',
  styleUrl: './benchmarks.dialog.css',
})
export class SharesDialog {
  protected readonly data = inject<SharesDialogData>(MAT_DIALOG_DATA);
  private readonly ref = inject(MatDialogRef<SharesDialog>);
  private readonly funnel = inject(FunnelRepository);

  protected readonly text = signal<Record<string, string>>(
    Object.fromEntries(
      this.data.coordinators.map((c) => [c.id, String(Math.round(c.share * 1000) / 10)]),
    ),
  );
  protected readonly from = signal(this.data.from);
  protected readonly error = signal<string | null>(null);
  protected readonly busy = signal(false);
  protected readonly total = computed(() =>
    Object.values(this.text()).reduce((t, v) => t + (Number(v) || 0), 0),
  );

  protected set(id: string, v: string): void {
    this.text.update((t) => ({ ...t, [id]: v }));
  }

  protected async save(event: Event, equal = false): Promise<void> {
    event.preventDefault();
    const shares = equal
      ? {}
      : Object.fromEntries(Object.entries(this.text()).map(([k, v]) => [k, Number(v)]));
    if (
      !equal &&
      (Object.values(shares).some((v) => !(v >= 0)) || !sharesAddUp(Object.values(shares)))
    ) {
      this.error.set('Shares must add up to 100%.');
      return;
    }
    this.busy.set(true);
    const problem = await this.funnel.saveShares(this.data.teamId, this.from(), shares);
    this.busy.set(false);
    if (problem) this.error.set(problem);
    else this.ref.close(true);
  }
}
