import { Component, computed, input } from '@angular/core';
import {
  CloserMonthFigures,
  closerMonthRows,
  closerYearTotals,
  neededPerMonth,
} from '@keystone/rules';
import { MonthNamePipe, RupeesShortPipe } from '../../../shared/format';

/** A closer's year as a table (spec 17, RNT-HOME-007; SRS §3.4 "Business tab"): target,
 *  booked, collected, variance and deals by month, the year so far, and what each month still
 *  needs (RNT-HOME-004). A month not started shows only its fixed and target. */
@Component({
  imports: [MonthNamePipe, RupeesShortPipe],
  selector: 'ks-closer-year-table',
  templateUrl: './closer-year-table.component.html',
})
export class CloserYearTableComponent {
  readonly months = input.required<readonly CloserMonthFigures[]>();
  readonly runningMonth = input.required<string>();

  protected readonly rows = computed(() => closerMonthRows(this.months(), this.runningMonth()));
  protected readonly totals = computed(() => closerYearTotals(this.rows()));
  protected readonly needed = computed(() => neededPerMonth(this.months(), this.runningMonth()));
  /** The fixed column only when the viewer may see the person's fixed pay. */
  protected readonly showsFixed = computed(() => this.months().some((m) => m.fixed !== null));
}
