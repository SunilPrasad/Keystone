/**
 * The words of the "My incentive" card and graph (spec 16, RNT-INC-006; wording from the old
 * app incentive/curve.js): the headline, the arrow to the next level, the band captions and the
 * plan in one line. Figures come from @keystone/rules.
 */
import {
  CountLevels,
  CountPlan,
  Curve,
  CurveLevel,
  RevenueLevels,
  RevenuePlan,
  rupees,
  rupeesShort,
} from '@keystone/rules';

export interface CurveWords {
  headline: string;
  arrow: string;
  /** One caption per band of the curve, lines split by "\n". */
  captions: string[];
  footer: string;
}

/** Who the headline is about: "You are", "Pod is" or "Priya is". */
export type Subject = 'you' | 'pod' | { name: string };

const LEVEL_NAME: Record<CurveLevel, string> = {
  first: 'your first ₹',
  target: 'Target',
  excellent: 'Excellent',
};
const percent = (rate: number) => `${Math.round(rate * 1000) / 10}%`;
const countText = (n: number) => String(Math.round(n * 100) / 100);
const pointsText = (n: number) => `${countText(n)} ${n === 1 ? 'point' : 'points'}`;

function subjectIs(subject: Subject): string {
  if (subject === 'you') return 'You are';
  if (subject === 'pod') return 'Pod is';
  return `${subject.name} is`;
}

export interface RevenueWordsInput {
  curve: Curve;
  levels: RevenueLevels;
  plan: RevenuePlan;
  subject: Subject;
  isPod: boolean;
  /** The fixed pay the levels come from, or null when the viewer may not see it. */
  fixed: number | null;
  split: number;
}

export function revenueWords(input: RevenueWordsInput): CurveWords {
  const { curve, levels, plan, subject } = input;
  const value = curve.marker.x;
  const amountAt = (level: CurveLevel) => curve.steps.find((s) => s.level === level)?.amount ?? 0;
  const atTarget = rupees(amountAt('target'));
  const who = subjectIs(subject);
  const ofWhat = input.isPod ? 'pod fixed pay' : 'fixed pay';
  const multiples = plan.multiples;
  let headline: string;
  if (!(levels.target > 0)) headline = 'No fixed pay is set, so there are no levels yet.';
  else if (value >= levels.excellent)
    headline = `Every extra ₹1L = ${rupees((plan.r3 * 100_000) / Math.max(1, input.split))}`;
  else if (value >= levels.target)
    headline = `${rupeesShort(levels.excellent - value)} more to Excellent (${rupees(amountAt('excellent'))})`;
  else if (value > levels.threshold)
    headline = `${who} ${rupeesShort(levels.target - value)} from Target (${atTarget})`;
  else
    headline =
      `${who} ${rupeesShort(levels.threshold - value)} from your incentive starting and ` +
      `${rupeesShort(levels.target - value)} from Target (${atTarget})`;
  const fixedText = input.fixed !== null ? ' ' + rupees(input.fixed) : '';
  const based = input.fixed !== null ? `Based on ${rupees(input.fixed)} ${ofWhat}: ` : '';
  return {
    headline,
    arrow: arrowText(curve, rupeesShort),
    captions: [
      '',
      `from ${rupeesShort(levels.threshold)}`,
      `from ${rupeesShort(levels.target)}\n(Target: ${multiples.target}× of ${ofWhat}${fixedText})`,
      `from ${rupeesShort(levels.excellent)}`,
    ],
    footer:
      `${based}${percent(plan.r1)} of brokerage from ${multiples.threshold}× to ${multiples.target}× · ` +
      `+${rupees(plan.bonus)} at ${multiples.target}× · ` +
      `${percent(plan.r2)} from ${multiples.target}× to ${multiples.excellent}× · ` +
      `${percent(plan.r3)} above ${multiples.excellent}× · no cap` +
      (input.split > 1 ? ` · split equally between ${input.split} managers` : ''),
  };
}

export interface CountWordsInput {
  curve: Curve;
  levels: CountLevels;
  plan: CountPlan;
  subject: Subject;
}

export function countWords(input: CountWordsInput): CurveWords {
  const { curve, levels, plan, subject } = input;
  const value = curve.marker.x;
  const amountAt = (level: CurveLevel) => curve.steps.find((s) => s.level === level)?.amount ?? 0;
  const atTarget = rupees(amountAt('target'));
  const firstPaid = levels.lo + 1;
  const who = subjectIs(subject);
  let headline: string;
  if (!(levels.x > 0)) headline = 'No target x is set for this month yet.';
  else if (value >= levels.hi) headline = `Every extra point = ${rupees(plan.r3)}`;
  else if (value >= levels.x)
    headline = `${pointsText(levels.hi - value)} more to Excellent (${rupees(amountAt('excellent'))})`;
  else if (firstPaid - value > 0)
    headline =
      `${who} ${pointsText(firstPaid - value)} from your first ₹ and ` +
      `${pointsText(levels.x - value)} from Target (${atTarget})`;
  else
    headline =
      `${who} ${pointsText(levels.x - value)} from Target — that takes you from ` +
      `${rupees(curve.earned)} to ${atTarget}`;
  const weights = plan.points
    ? ' · points per deal: ' +
      Object.entries(plan.points)
        .map(([dealType, points]) => `${dealType} ${points}`)
        .join(', ')
    : '';
  return {
    headline,
    arrow: levels.x > 0 ? arrowText(curve, pointsText) : '',
    captions: [
      '',
      `from ${levels.lo + 1}`,
      `from ${countText(levels.x)}\n(your target)`,
      `above ${levels.hi}`,
    ],
    footer:
      `${rupees(plan.r1)} per point above ${levels.lo} · +${rupees(plan.bonus)} at ${countText(levels.x)} · ` +
      `${rupees(plan.r2)} per point up to ${levels.hi} · ${rupees(plan.r3)} per point above · no cap${weights}`,
  };
}

function arrowText(curve: Curve, amount: (gap: number) => string): string {
  const next = curve.next;
  return next && next.gap > 0 ? `${amount(next.gap)} more to ${LEVEL_NAME[next.level]}` : '';
}
