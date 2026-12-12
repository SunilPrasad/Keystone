import { Component, computed, input, linkedSignal, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import {
  Benchmarks,
  closerPlan,
  closerTiles,
  paceFraction,
  rupeesShort,
  Weekday,
  workingDaysElapsed,
  workingDaysInMonth,
} from '@keystone/rules';
import { IncentivePerson } from '../../../../data/incentive.repository';
import { DayPipe, monthLabel } from '../../../../shared/format';

const DAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** "Where <person> stands" on Home (spec 17; SRS §3.4 part 2, old app closer_stand_app.js): a
 *  Sales Executive's or Manager's own activity and pipeline against the month plan worked back
 *  from their own Target level. */
@Component({
  imports: [MatFormFieldModule, MatSelectModule, MatButtonModule, DayPipe],
  selector: 'ks-where-stands',
  templateUrl: './where-stands.component.html',
  styleUrl: './where-stands.component.css',
})
export class WhereStandsComponent {
  /** The closers the viewer may see (managers and Sales Executives). */
  readonly people = input.required<readonly IncentivePerson[]>();
  readonly month = input.required<string>();
  readonly today = input.required<string>();
  readonly weeklyOff = input.required<readonly number[]>();
  readonly benchmarks = input.required<Benchmarks>();
  readonly netPerDeal = input.required<number>();
  readonly minimums = input.required<{ activeOffers: number; hotProspects: number }>();
  /** Admins enter counts for anyone; everyone else only their own. */
  readonly isAdmin = input(false);
  readonly enter = output<IncentivePerson>();

  protected readonly chosenId = linkedSignal<readonly IncentivePerson[], string | null>({
    source: this.people,
    computation: (ps, prev) =>
      (prev && ps.some((p) => p.rosterId === prev.value) ? prev.value : null) ??
      ps.find((p) => p.mine)?.rosterId ??
      ps[0]?.rosterId ??
      null,
  });
  protected readonly person = computed(
    () => this.people().find((p) => p.rosterId === this.chosenId()) ?? null,
  );
  protected readonly running = computed(
    () => this.month().slice(0, 7) === this.today().slice(0, 7),
  );

  /** The person's own Target level: Target multiple × their fixed pay, or × Pod Pay for a manager. */
  protected readonly target = computed(() => {
    const p = this.person();
    if (!p || (p.kind !== 'pod' && p.kind !== 'revenue') || !p.base || !p.revenuePlan) return 0;
    return p.revenuePlan.multiples.target * p.base;
  });

  protected readonly lead = computed(() => {
    const p = this.person();
    if (!p) return '';
    const off = this.weeklyOff() as Weekday[];
    const parts = [monthLabel(this.month())];
    if (this.target()) parts.push(`target ${rupeesShort(this.target())}`);
    if (this.running()) {
      parts.push(
        `working day ${workingDaysElapsed(this.today(), off)} of ${workingDaysInMonth(this.today(), off)}` +
          (off.length ? ` (${off.map((d) => DAY[d]).join(', ')} off)` : ''),
      );
    }
    return parts.join(' · ');
  });

  protected readonly tiles = computed(() => {
    const p = this.person();
    if (!p) return [];
    const gate = p.depthGate;
    const plan = closerPlan(this.target(), this.netPerDeal(), this.benchmarks(), gate);
    const fraction = this.running()
      ? paceFraction(this.month(), this.today(), this.weeklyOff(), p.joinedOn, p.leftOn)
      : 1;
    return closerTiles({
      counts: p.counts,
      plan,
      depthGate: gate,
      minimums: this.minimums(),
      deals: p.deals,
      podDeals: p.seat === 'manager' ? p.podDeals : undefined,
      fraction,
      running: this.running(),
    });
  });

  protected readonly canEnter = computed(() => {
    const p = this.person();
    return !!p && (this.isAdmin() || p.mine);
  });
}
