import { Component, computed, input } from '@angular/core';
import { MonthSummary } from '../../../../data/rentals.repository';
import { MonthNamePipe, RupeesShortPipe } from '../../../../shared/format';
import { ZoneLabelComponent } from '../../../../shared/ui/zone-label/zone-label.component';

/** The year's months in a table, with an FY total (old app "Month table"). */
@Component({
  imports: [MonthNamePipe, RupeesShortPipe, ZoneLabelComponent],
  selector: 'ks-month-table',
  templateUrl: './month-table.component.html',
})
export class MonthTableComponent {
  readonly months = input.required<MonthSummary[]>();
  /** The chosen month, highlighted. */
  readonly chosen = input.required<string>();
  /** Months after this one have no brokerage yet. */
  readonly upTo = input.required<string>();
  /** Finance budget by month; shown only to admins. */
  readonly budgets = input<Map<string, number> | null>(null);

  protected readonly showPod = computed(() => this.months().some((m) => m.podPay !== null));
  protected readonly rows = computed(() =>
    this.months().map((m) => {
      const key = m.month.slice(0, 10);
      const started = key <= this.upTo();
      const budget = this.budgets()?.get(key) ?? null;
      return {
        ...m,
        key,
        started,
        budget,
        variance: started ? m.brokerage - m.target : null,
        pct: started && m.target ? Math.round((m.brokerage / m.target) * 100) : null,
      };
    }),
  );
  protected readonly total = computed(() => {
    const r = this.rows();
    const done = r.filter((x) => x.started);
    const target = r.reduce((t, x) => t + x.target, 0);
    const brokerage = done.reduce((t, x) => t + x.brokerage, 0);
    const budget = r.reduce((t, x) => t + (x.budget ?? 0), 0);
    return {
      target,
      brokerage,
      variance: brokerage - target,
      pct: target ? Math.round((brokerage / target) * 100) : null,
      rented: done.reduce((t, x) => t + x.rented, 0),
      budget,
    };
  });
}
