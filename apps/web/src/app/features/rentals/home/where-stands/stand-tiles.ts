/**
 * The six tiles of "Where <person> stands" in words (spec 17, RNT-HOME-001; wording from the
 * old app closer_stand.js), from the figures of closerStanding in @keystone/rules.
 */
import { CloserStanding, NowFigure, PaceFigure, StandState } from '@keystone/rules';

export interface StandTile {
  key: 'visited' | 'offers' | 'depth' | 'active' | 'hot' | 'deals';
  label: string;
  /** VS PACE, VS TARGET or NOW. */
  tag: string;
  big: string;
  lines: string[];
  state: StandState;
}

/** +3 · −10 · 0 */
export function signed(n: number): string {
  return n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0';
}

/** `podDeals` is shown on a manager's deals tile; `isRunning` compares with pace, not target. */
export function standTiles(
  standing: CloserStanding,
  isRunning: boolean,
  podDeals: number | null,
): StandTile[] {
  const tag = isRunning ? 'VS PACE' : 'VS TARGET';
  const against = isRunning ? 'expected by today' : 'target';
  const pod = podDeals !== null ? [`the pod closed ${podDeals}`] : [];

  const countTile = (
    key: 'visited' | 'offers',
    label: string,
    verb: string,
    figure: PaceFigure,
  ): StandTile => {
    const tile = { key, label, tag, state: figure.state };
    if (figure.state === 'na') return { ...tile, big: '—', lines: ['target not set'] };
    if (figure.gap === null) {
      return {
        ...tile,
        big: '—',
        lines: [
          'Enter your day-end counts to see where you stand',
          `month target ${figure.target}`,
        ],
      };
    }
    return {
      ...tile,
      big: signed(figure.gap),
      lines: [
        `${figure.done} ${verb} vs ${figure.expected} ${against}`,
        `month target ${figure.target}`,
      ],
    };
  };

  const nowTile = (key: 'active' | 'hot', label: string, what: string, figure: NowFigure) => ({
    key,
    label,
    tag: 'NOW',
    big: figure.now === null ? '—' : String(figure.now),
    lines: [`${what} · your day-end count`, `target ${figure.minimum}+`],
    state: figure.state,
  });

  const { depth, deals } = standing;
  const depthTile: StandTile = {
    key: 'depth',
    label: 'Display depth',
    tag: '',
    state: depth.state,
    ...(depth.value === null
      ? { big: '—', lines: ['Enter visits and show & tells to see this'] }
      : {
          big: `${Math.round(depth.value * 10) / 10}×`,
          lines: [
            `${depth.snt} show & tells ÷ ${depth.visited} visited renters`,
            `target ${depth.gate}×`,
          ],
        }),
  };

  return [
    countTile('visited', 'Visits done', 'done', standing.visited),
    countTile('offers', 'Offers sent', 'sent', standing.offers),
    depthTile,
    nowTile('active', 'Active offers', 'offers live today', standing.activeOffers),
    nowTile('hot', 'Hot prospects', 'prospects you are working', standing.hotProspects),
    dealsTile(deals, tag, against, pod),
  ];
}

function dealsTile(deals: PaceFigure, tag: string, against: string, pod: string[]): StandTile {
  const tile = { key: 'deals' as const, label: 'Deals closed', tag, state: deals.state };
  if (deals.done === null)
    return { ...tile, big: '—', lines: ['before deal logging started', ...pod] };
  if (!(deals.target > 0)) {
    return {
      ...tile,
      big: String(deals.done),
      lines: [`${deals.done} closed`, 'target not set', ...pod],
    };
  }
  return {
    ...tile,
    big: signed(deals.gap ?? 0),
    lines: [
      `${deals.done} closed vs ${deals.expected} ${against}`,
      `month target ${deals.target}`,
      ...pod,
    ],
  };
}
