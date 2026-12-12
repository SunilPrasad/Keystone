import { Component, computed, input, linkedSignal, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { rupeesShort, Zone, ZONE_LABEL } from '@keystone/rules';
import { ChartConfiguration } from 'chart.js';
import { IncentivePerson } from '../../../../data/incentive.repository';
import { monthLabel } from '../../../../shared/format';
import { ChartComponent } from '../../../../shared/ui/chart/chart.component';
import { incentiveChart } from './incentive-chart';
import { incentiveView } from './my-incentive-view';

/** "My incentive" on Home (spec 16, RNT-INC-006; old app incentive tile): the person's pay curve
 *  for the month, where they are on it and what the next step takes. Admins see everyone in a
 *  pay seat, a manager themselves and the Sales Executives, anyone else only themselves (the
 *  database decides). */
@Component({
  imports: [ChartComponent, MatFormFieldModule, MatSelectModule, MatButtonModule],
  selector: 'ks-my-incentive',
  templateUrl: './my-incentive.component.html',
  styleUrl: './my-incentive.component.css',
})
export class MyIncentiveComponent {
  readonly people = input.required<readonly IncentivePerson[]>();
  readonly month = input.required<string>();
  readonly running = input(true);
  /** Admins set a coordinator's target x. */
  readonly canSetX = input(false);
  readonly setX = output<IncentivePerson>();

  protected readonly chosenId = linkedSignal<readonly IncentivePerson[], string | null>({
    source: this.people,
    computation: (people, previous) =>
      (previous && people.some((p) => p.rosterId === previous.value) ? previous.value : null) ??
      people.find((p) => p.mine)?.rosterId ??
      people[0]?.rosterId ??
      null,
  });
  protected readonly monthText = computed(() => monthLabel(this.month()));

  protected readonly view = computed(() => {
    const person = this.people().find((p) => p.rosterId === this.chosenId());
    return person ? incentiveView(person, this.monthText(), this.running()) : null;
  });

  protected readonly chart = computed<ChartConfiguration | null>(() => {
    const view = this.view();
    if (!view?.curve || !view.words) return null;
    const person = view.person;
    const isCount = person.kind === 'count';
    const marker = view.curve.marker.x;
    return incentiveChart(view.curve, {
      count: isCount,
      valueText: isCount ? `${marker} ${marker === 1 ? 'point' : 'points'}` : rupeesShort(marker),
      xTitle: isCount
        ? 'Points this month'
        : person.kind === 'pod'
          ? 'Pod brokerage this month (₹)'
          : 'Brokerage you closed this month (₹)',
      bonus: isCount ? person.countPlan!.bonus : person.revenuePlan!.bonus,
      captions: view.words.captions,
      arrow: view.words.arrow,
    }) as unknown as ChartConfiguration;
  });

  protected zoneText(zone: Zone | null): string {
    return zone ? ZONE_LABEL[zone] : '';
  }
}
