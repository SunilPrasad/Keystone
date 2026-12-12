/**
 * "Where <person> stands" (spec 17; SRS §3.4 part 2): the six tiles of a Sales Executive's or
 * Manager's own activity and pipeline, against their own month plan. Pure functions; old app
 * closer_stand.js. Pace tiles are green or red; depth, active offers and hot prospects are
 * green or amber (a warning, never a hold); a target that is not set is grey.
 */

export interface CloserCounts {
  visited: number | null;
  snt: number | null;
  offers: number | null;
  active_offers: number | null;
  hot_prospects: number | null;
}

export interface CloserStandInput {
  /** The person's own day-end counts, or null when nothing is typed for the month. */
  counts: CloserCounts | null;
  /** The month plan worked back from their own Target level. */
  plan: { visited: number; offers: number; deals: number };
  depthGate: number;
  minimums: { activeOffers: number; hotProspects: number };
  /** Deals they closed in the month; null before deal logging started. */
  deals: number | null;
  /** The pod's deals, shown on a manager's deals tile. */
  podDeals?: number | null;
  /** Share of the month's working days gone (1 for a past month). */
  fraction: number;
  /** The running month: tiles compare with "expected by today", otherwise with the month target. */
  running: boolean;
}

export type TileState = 'ok' | 'bad' | 'warn' | 'na' | '';

export interface StandTile {
  key: 'visited' | 'offers' | 'depth' | 'active' | 'hot' | 'deals';
  label: string;
  /** VS PACE, VS TARGET or NOW. */
  tag: string;
  big: string;
  lines: string[];
  state: TileState;
}

/** +3 · −10 · 0 */
export function signed(n: number): string {
  return n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0';
}

/** Expected by today = round(month target × fraction of working days gone). */
export function expectedBy(target: number, fraction: number): number {
  return Math.round(Math.round(target * fraction * 1e6) / 1e6);
}

export function closerTiles(o: CloserStandInput): StandTile[] {
  const c = o.counts;
  const tag = o.running ? 'VS PACE' : 'VS TARGET';
  const by = o.running ? 'expected by today' : 'target';
  const flow = (
    key: 'visited' | 'offers',
    label: string,
    verb: string,
    done: number | null,
    target: number,
  ): StandTile => {
    if (!(target > 0)) return { key, label, tag, big: '—', lines: ['target not set'], state: 'na' };
    if (!c || done === null) {
      return {
        key,
        label,
        tag,
        big: '—',
        lines: ['Enter your day-end counts to see where you stand', `month target ${target}`],
        state: '',
      };
    }
    const exp = expectedBy(target, o.fraction);
    const gap = done - exp;
    return {
      key,
      label,
      tag,
      big: signed(gap),
      lines: [`${done} ${verb} vs ${exp} ${by}`, `month target ${target}`],
      state: gap >= 0 ? 'ok' : 'bad',
    };
  };

  const visited = c?.visited ?? null;
  const snt = c?.snt ?? null;
  const depth = visited && snt !== null ? snt / visited : null;
  const depthTile: StandTile =
    depth === null
      ? {
          key: 'depth',
          label: 'Display depth',
          tag: '',
          big: '—',
          lines: ['Enter visits and show & tells to see this'],
          state: 'na',
        }
      : {
          key: 'depth',
          label: 'Display depth',
          tag: '',
          big: `${Math.round(depth * 10) / 10}×`,
          lines: [`${snt} show & tells ÷ ${visited} visited renters`, `target ${o.depthGate}×`],
          state: depth >= o.depthGate ? 'ok' : 'warn',
        };

  const stock = (
    key: 'active' | 'hot',
    label: string,
    value: number | null,
    min: number,
    what: string,
  ): StandTile =>
    value === null
      ? {
          key,
          label,
          tag: 'NOW',
          big: '—',
          lines: [`${what} · your day-end count`, `target ${min}+`],
          state: 'na',
        }
      : {
          key,
          label,
          tag: 'NOW',
          big: String(value),
          lines: [`${what} · your day-end count`, `target ${min}+`],
          state: value >= min ? 'ok' : 'warn',
        };

  const pod =
    o.podDeals !== undefined && o.podDeals !== null ? [`the pod closed ${o.podDeals}`] : [];
  let deals: StandTile;
  if (o.deals === null) {
    deals = {
      key: 'deals',
      label: 'Deals closed',
      tag,
      big: '—',
      lines: ['before deal logging started', ...pod],
      state: 'na',
    };
  } else if (!(o.plan.deals > 0)) {
    deals = {
      key: 'deals',
      label: 'Deals closed',
      tag,
      big: String(o.deals),
      lines: [`${o.deals} closed`, 'target not set', ...pod],
      state: 'na',
    };
  } else {
    const exp = expectedBy(o.plan.deals, o.fraction);
    const gap = o.deals - exp;
    deals = {
      key: 'deals',
      label: 'Deals closed',
      tag,
      big: signed(gap),
      lines: [`${o.deals} closed vs ${exp} ${by}`, `month target ${o.plan.deals}`, ...pod],
      state: gap >= 0 ? 'ok' : 'bad',
    };
  }

  return [
    flow('visited', 'Visits done', 'done', visited, o.plan.visited),
    flow('offers', 'Offers sent', 'sent', c?.offers ?? null, o.plan.offers),
    depthTile,
    stock(
      'active',
      'Active offers',
      c?.active_offers ?? null,
      o.minimums.activeOffers,
      'offers live today',
    ),
    stock(
      'hot',
      'Hot prospects',
      c?.hot_prospects ?? null,
      o.minimums.hotProspects,
      'prospects you are working',
    ),
    deals,
  ];
}
