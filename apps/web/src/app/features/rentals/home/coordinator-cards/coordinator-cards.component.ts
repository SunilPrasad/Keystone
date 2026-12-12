import { Component, computed, input } from '@angular/core';
import {
  Counts,
  expectedByToday,
  FunnelPart,
  FunnelView,
  paceFraction,
  Plan,
  PlanStage,
  Weekday,
  workingDaysElapsed,
  workingDaysInMonth,
} from '@keystone/rules';
import { CountPipe, monthLabel, rate } from '../../../../shared/format';

interface Tile {
  label: string;
  done: number | null;
  exp: number | null;
  red: boolean;
  green: boolean;
}
interface Card {
  key: string;
  name: string;
  you: boolean;
  planPct: number | null;
  points: number | null;
  /** The coordinator's target x for the month (prorated), when the viewer may see it. */
  x: number | null;
  depth: { cls: 'ok' | 'warn' | 'none'; text: string };
  own: Tile[];
  agr: { label: string; value: number | null }[];
  weak: string;
  needs: string[];
  empty: boolean;
}

const TEAM_STAGES: PlanStage[] = [
  'postings',
  'leads',
  'prospects',
  'visited',
  'snt',
  'offers',
  'rented',
];
const OWN_STAGES: PlanStage[] = ['visited', 'snt', 'offers', 'rented'];
const LABEL: Record<PlanStage, string> = {
  postings: 'Postings',
  leads: 'Leads',
  prospects: 'Prospects',
  visited: 'Visited',
  snt: 'S&T',
  offers: 'Offers',
  rented: 'Rented',
};

/** The coordinator cards on Home, laid out as the old app's (SRS §3.3, scBoardHtml / coordCardHtml):
 *  a team card when there are two or more coordinators, then one card per coordinator. In the
 *  running month each count is shown against what is expected by today, by working days from the
 *  person's own start in the month. */
@Component({
  imports: [CountPipe],
  selector: 'ks-coordinator-cards',
  templateUrl: './coordinator-cards.component.html',
  styleUrl: './coordinator-cards.component.css',
})
export class CoordinatorCardsComponent {
  readonly view = input.required<FunnelView>();
  /** The coordinators to show, by roster id. */
  readonly show = input.required<readonly string[]>();
  /** The "Team — all coordinators" card (not for coordinators, who see only their own). */
  readonly showTeam = input(false);
  readonly showUnassigned = input(false);
  readonly month = input.required<string>();
  readonly today = input.required<string>();
  readonly weeklyOff = input.required<readonly number[]>();
  /** Joining and leaving dates by roster id, for part months. */
  /** Each coordinator's prorated target x by roster id, where known (spec 16). */
  readonly targets = input<ReadonlyMap<string, number>>(new Map());
  readonly dates = input<ReadonlyMap<string, { joinedOn: string; leftOn: string | null }>>(
    new Map(),
  );

  protected readonly monthText = computed(() => monthLabel(this.month()));
  protected readonly running = computed(
    () => this.month().slice(0, 7) === this.today().slice(0, 7),
  );
  protected readonly heading = computed(() => {
    const day = workingDaysElapsed(this.today(), this.weeklyOff() as Weekday[]);
    const total = workingDaysInMonth(this.month(), this.weeklyOff() as Weekday[]);
    return {
      title: `Coordinators — ${monthLabel(this.month())}`,
      sub: `${this.running() ? `expected by working day ${day} of ${total}` : 'month plan'} · plan = the revenue target worked back through the benchmarks`,
    };
  });
  protected readonly ownHead = computed(
    () =>
      `Your renter funnel — own renters · ${this.running() ? `done / expected by working day ${workingDaysElapsed(this.today(), this.weeklyOff() as Weekday[])}` : 'done / month plan'}`,
  );

  protected readonly cards = computed<Card[]>(() => {
    const v = this.view();
    const active = v.coordinators.filter((c) => c.active).length;
    const frac = (from: string | null = null, to: string | null = null) =>
      paceFraction(this.month(), this.today(), this.weeklyOff(), from, to);
    const cards: Card[] = [];
    if (this.showTeam() && active > 1) {
      const pts = v.coordinators.reduce<number | null>(
        (t, c) => (c.points == null ? t : (t ?? 0) + c.points),
        null,
      );
      cards.push(
        this.card(
          'team',
          'Team — all coordinators',
          false,
          null,
          pts,
          v.team,
          TEAM_STAGES,
          frac(),
          [v.agr.visited, v.agr.snt, v.agr.offers, v.agr.rented],
          true,
        ),
      );
    }
    for (const c of v.coordinators.filter((x) => this.show().includes(x.id))) {
      const d = this.dates().get(c.id);
      cards.push(
        this.card(
          c.id,
          c.name,
          c.mine,
          active > 1 && c.active ? Math.round(c.share * 100) : null,
          c.points,
          c,
          OWN_STAGES,
          frac(d?.joinedOn ?? null, d?.leftOn ?? null),
          [c.agr.visited, c.agr.snt, c.agr.offers, c.agr.rented],
          c.hasCounts || (c.counts.rented ?? 0) > 0,
        ),
      );
    }
    return cards;
  });

  private card(
    key: string,
    name: string,
    you: boolean,
    planPct: number | null,
    points: number | null,
    p: FunnelPart,
    stages: PlanStage[],
    fraction: number,
    agr: (number | null)[],
    hasData: boolean,
  ): Card {
    const exp: Plan = this.running() ? expectedByToday(p.plan, fraction) : p.plan;
    const own = stages.map((s) => {
      const done = hasData ? (p.counts[s as keyof Counts] ?? null) : null;
      const e = exp[s];
      return {
        label: LABEL[s],
        done,
        exp: e,
        red: done != null && done < e,
        green: done != null && e > 0 && done > e,
      };
    });
    const w = p.weakest;
    return {
      key,
      name,
      you,
      planPct,
      points,
      x: this.targets().get(key) ?? null,
      depth:
        p.depth == null
          ? { cls: 'none', text: '— no visits yet' }
          : p.gate.isOpen
            ? { cls: 'ok', text: `${p.depth.toFixed(1)}× on target` }
            : { cls: 'warn', text: `${p.depth.toFixed(1)}× warning` },
      own,
      agr: ['Visited', 'S&T', 'Offers', 'Rented'].map((label, i) => ({
        label,
        value: hasData ? agr[i] : null,
      })),
      weak: w
        ? `Weakest step: ${w.label} (${rate(w.actual, w.times)} vs ${rate(w.bench, w.times)})`
        : '',
      needs: (p.takes ?? [])
        .filter((n) => (n.stage === 'offers' || n.stage === 'visited') && n.need > 0)
        .map(
          (n) =>
            `${n.need} more ${n.stage === 'offers' ? 'offers' : 'visited renters'}${n.perDay == null ? '' : ` (${n.perDay}/day)`}`,
        ),
      empty: !hasData,
    };
  }
}
