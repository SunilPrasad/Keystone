import { Component, computed, input, linkedSignal, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import {
  countLevels,
  Curve,
  depthGate,
  depthOf,
  incentiveCurve,
  revenueLevels,
  rupees,
  rupeesShort,
  ZONE_LABEL,
  Zone,
} from '@keystone/rules';
import { IncentivePerson } from '../../../../data/incentive.repository';
import { monthLabel } from '../../../../shared/format';
import { ChartComponent } from '../../../../shared/ui/chart/chart.component';
import { ChartConfiguration } from 'chart.js';
import { incentiveChart } from './incentive-chart';

const SEAT: Record<IncentivePerson['seat'], string> = {
  manager: 'Manager',
  executive: 'Sales Executive',
  coordinator: 'Coordinator',
};

interface View {
  person: IncentivePerson;
  /** Why there is no graph, when there is none. */
  message: string | null;
  curve: Curve | null;
  sub: string;
  zone: Zone | null;
  depth: { cls: 'ok' | 'warn'; text: string } | null;
}

/** "My incentive" on Home (spec 16; old app incentive tile): the person's pay curve for the
 *  month, where they are on it and what the next step takes. Admins see everyone in a pay seat,
 *  a manager themselves and the Sales Executives, anyone else only themselves (the database
 *  decides). */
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
    computation: (ps, prev) =>
      (prev && ps.some((p) => p.rosterId === prev.value) ? prev.value : null) ??
      ps.find((p) => p.mine)?.rosterId ??
      ps[0]?.rosterId ??
      null,
  });
  protected readonly monthText = computed(() => monthLabel(this.month()));

  protected readonly view = computed<View | null>(() => {
    const p = this.people().find((x) => x.rosterId === this.chosenId());
    if (!p) return null;
    const label = p.designation || SEAT[p.seat];
    const when = this.running() ? 'so far' : `in ${this.monthText()}`;
    const d = depthOf(p.depthSnt, p.depthVisited);
    const gate = d === null ? null : depthGate(d, p.depthGate);
    const depth = gate
      ? {
          cls: gate.open ? ('ok' as const) : ('warn' as const),
          text: `Depth ${Math.round(d! * 10) / 10}× · ${gate.text}`,
        }
      : null;
    const base = { person: p, curve: null, zone: null, depth, sub: label };
    if (p.kind === 'none') {
      return {
        ...base,
        message:
          'No incentive plan: a closer who is not in Pod Pay earns no incentive from their closings; the deals count toward the pod.',
      };
    }
    if (p.value === null) {
      return {
        ...base,
        message: `Deals were not logged one by one in ${this.monthText()}, so ${p.seat === 'coordinator' ? 'points' : 'own closings'} are not known for it.`,
      };
    }
    const subject = p.kind === 'pod' ? 'pod' : p.mine ? 'you' : p.name;
    if (p.kind === 'count') {
      if (!(p.x && p.x > 0)) {
        return {
          ...base,
          message: `No target x is set for ${p.mine ? 'you' : p.name} for ${this.monthText()} yet, so there is no graph and the incentive is ₹0.`,
        };
      }
      const lv = countLevels(p.x, p.share, p.countPlan!);
      const curve = incentiveCurve({
        kind: 'count',
        value: p.value,
        subject,
        count: { levels: lv, plan: p.countPlan! },
      });
      const pts = `${p.value} ${p.value === 1 ? 'point' : 'points'}`;
      return {
        ...base,
        message: null,
        curve,
        zone: curve.zone,
        sub: `${label} · ${pts} ${when} · ${rupees(curve.earned)} earned ${when}${p.share < 1 ? ` · target x ${p.x} × ${Math.round(p.share * 100)}% of the month = ${lv.x}` : ''}`,
      };
    }
    if (!(p.base && p.base > 0)) {
      return {
        ...base,
        message: 'No fixed pay is set for this month, so there are no levels yet.',
      };
    }
    const lv = revenueLevels(p.base, p.revenuePlan!);
    const curve = incentiveCurve({
      kind: p.kind,
      value: p.value,
      subject,
      revenue: {
        levels: lv,
        plan: p.revenuePlan!,
        base: p.fixed,
        split: p.kind === 'pod' ? p.managers : 1,
      },
    });
    const what =
      p.kind === 'pod'
        ? `pod brokerage ${rupeesShort(p.value)} ${when}`
        : `${rupeesShort(p.value)} brokerage closed ${when}`;
    return {
      ...base,
      message: null,
      curve,
      zone: curve.zone,
      sub: `${label} · ${what} · ${rupees(curve.earned)} earned ${when}`,
    };
  });

  protected readonly chart = computed<ChartConfiguration | null>(() => {
    const v = this.view();
    if (!v?.curve) return null;
    const p = v.person;
    const count = p.kind === 'count';
    return incentiveChart(v.curve, {
      count,
      valueText: count
        ? `${v.curve.marker.x} ${v.curve.marker.x === 1 ? 'point' : 'points'}`
        : rupeesShort(v.curve.marker.x),
      xTitle: count
        ? 'Points this month'
        : p.kind === 'pod'
          ? 'Pod brokerage this month (₹)'
          : 'Brokerage you closed this month (₹)',
      bonus: count ? p.countPlan!.bonus : p.revenuePlan!.bonus,
    }) as unknown as ChartConfiguration;
  });

  protected zoneText(z: Zone | null): string {
    return z ? ZONE_LABEL[z] : '';
  }
}
