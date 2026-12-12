/**
 * A closer's Home (spec 17, SRS §3.4 parts 1 and 3): the one "Do next" instruction, chosen by
 * the largest shortfall (old app se_home/doNext.js), and the Money block (se_home/pace.js).
 * Returns figures only; the words are the screen's.
 */
import { RevenueLevels, revenueIncentive, RevenuePlan } from './incentive';

export type DoNextKey = 'offers' | 'visits' | 'hot' | 'active' | 'deals' | 'depth' | 'brokerage';

/** Ties are broken in this order (SRS §3.4 part 1). */
export const DO_NEXT_PRIORITY: DoNextKey[] = [
  'offers',
  'visits',
  'hot',
  'active',
  'deals',
  'depth',
  'brokerage',
];
/** A brokerage step is suggested only when it is within this share of the next level. */
const NEAR_LEVEL = 0.25;

export interface PaceCount {
  done: number | null;
  expected: number;
  target: number;
}
export interface NowCount {
  now: number | null;
  minimum: number;
}
export interface RevenueStep {
  level: 'first' | 'target' | 'excellent';
  /** The measure at that level, in ₹. */
  at: number;
  gap: number;
  /** The incentive there, in ₹. */
  amount: number;
}

export interface DoNextInput {
  isRunningMonth: boolean;
  visits: PaceCount;
  offers: PaceCount;
  deals: PaceCount;
  hotProspects: NowCount;
  activeOffers: NowCount;
  depth: { value: number | null; gate: number };
  nextStep: RevenueStep | null;
}

export type DoNextItem =
  | { key: 'offers' | 'visits' | 'deals'; shortfall: number; gap: number }
  | { key: 'hot' | 'active'; shortfall: number; need: number; now: number; minimum: number }
  | { key: 'depth'; shortfall: number; value: number; gate: number; more: number }
  | { key: 'brokerage'; shortfall: number; step: RevenueStep };

export interface DoNext {
  /** Hidden outside the running month. */
  isShown: boolean;
  /** Largest shortfall first: the first is the instruction, the next two are "also". */
  items: DoNextItem[];
}

/** SRS §3.4 part 1: what to do next, by the largest shortfall. */
export function doNext(input: DoNextInput): DoNext {
  if (!input.isRunningMonth) return { isShown: false, items: [] };
  const items: DoNextItem[] = [];
  for (const key of ['offers', 'visits', 'deals'] as const) {
    const pace = input[key];
    if (pace.target > 0 && pace.done !== null && pace.expected > 0 && pace.done < pace.expected) {
      items.push({
        key,
        shortfall: (pace.expected - pace.done) / pace.expected,
        gap: pace.expected - pace.done,
      });
    }
  }
  const nowItems = [
    ['hot', input.hotProspects],
    ['active', input.activeOffers],
  ] as const;
  for (const [key, count] of nowItems) {
    if (count.minimum > 0 && count.now !== null && count.now < count.minimum) {
      items.push({
        key,
        shortfall: (count.minimum - count.now) / count.minimum,
        need: count.minimum - count.now,
        now: count.now,
        minimum: count.minimum,
      });
    }
  }
  const { value, gate } = input.depth;
  if (value !== null && gate > 0 && value < gate) {
    items.push({
      key: 'depth',
      shortfall: (gate - value) / gate,
      value,
      gate,
      more: Math.ceil(gate - value - 1e-9),
    });
  }
  const step = input.nextStep;
  if (step && step.at > 0 && step.gap > 0 && step.gap / step.at <= NEAR_LEVEL) {
    items.push({ key: 'brokerage', shortfall: step.gap / step.at, step });
  }
  const rank = (key: DoNextKey) => DO_NEXT_PRIORITY.indexOf(key);
  items.sort((a, b) => b.shortfall - a.shortfall || rank(a.key) - rank(b.key));
  return { isShown: true, items };
}

/** The next revenue level above the measure, and the incentive there; null above Excellent. */
export function nextRevenueStep(
  value: number,
  levels: RevenueLevels,
  plan: RevenuePlan,
  split = 1,
): RevenueStep | null {
  const incentiveAt = (brokerage: number) =>
    Math.round(revenueIncentive(brokerage, levels, plan) / Math.max(1, split));
  if (value < levels.threshold)
    return { level: 'first', at: levels.threshold, gap: levels.threshold - value, amount: 0 };
  if (value < levels.target)
    return {
      level: 'target',
      at: levels.target,
      gap: levels.target - value,
      amount: incentiveAt(levels.target),
    };
  if (value < levels.excellent) {
    return {
      level: 'excellent',
      at: levels.excellent,
      gap: levels.excellent - value,
      amount: incentiveAt(levels.excellent),
    };
  }
  return null;
}

export interface MoneyPace {
  target: number;
  /** Target × the share of working days gone. */
  toDate: number;
  booked: number;
  /** Booked − target to date; negative when behind. */
  vsPace: number;
  percentOfPace: number | null;
  /** When behind: how many deals of the average size close the gap. */
  dealsBehind: number;
}

/** SRS §3.4 part 3: target to date, booked and the gap. */
export function moneyPace(
  target: number,
  booked: number,
  fraction: number,
  averageDeal: number,
): MoneyPace {
  const toDate = target * Math.min(1, Math.max(0, fraction));
  const vsPace = booked - toDate;
  return {
    target,
    toDate,
    booked,
    vsPace,
    percentOfPace: toDate > 0 ? Math.round((booked / toDate) * 100) : null,
    dealsBehind: vsPace < 0 && averageDeal > 0 ? Math.ceil(-vsPace / averageDeal - 1e-9) : 0,
  };
}
