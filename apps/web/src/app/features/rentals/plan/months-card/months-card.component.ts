/**
 * Plan › Months: each month of the financial year with its pod Target, override, target used,
 * finance budget, typed history (before deal logging) and lock (RNT-TGT-001, RNT-TGT-004,
 * PLT-015). Admins edit, lock and unlock; managers read.
 */
import { Component, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MonthNamePipe, RupeesPipe } from '../../../../shared/format';

export interface PlanMonthRow {
  month: string;
  /** Target multiple × Pod Pay; null when the viewer may not see Pod Pay. */
  podTarget: number | null;
  override: number | null;
  targetUsed: number;
  /** Null for those who may not see the budget. */
  budget: number | null;
  isBeforeLogging: boolean;
  historyBrokerage: number | null;
  historyRented: number | null;
  isLocked: boolean;
}

@Component({
  imports: [MatButtonModule, RupeesPipe, MonthNamePipe],
  selector: 'ks-plan-months-card',
  templateUrl: './months-card.component.html',
  styleUrl: './months-card.component.css',
})
export class MonthsCardComponent {
  readonly rows = input.required<PlanMonthRow[]>();
  readonly chosenMonth = input.required<string>();
  readonly isAdmin = input(false);
  readonly edit = output<PlanMonthRow>();
  readonly lock = output<PlanMonthRow>();
  readonly unlock = output<PlanMonthRow>();
}
