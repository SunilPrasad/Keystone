/**
 * What the "My incentive" card shows for one person (spec 16, RNT-INC-006): the incentive from
 * personIncentive (worked out once, SRS B-08), the graph from incentive-curve, and the words.
 */
import {
  CountLevels,
  countCurve,
  Curve,
  depthGate,
  depthOf,
  NoIncentiveReason,
  personIncentive,
  RevenueLevels,
  revenueCurve,
  rupees,
  rupeesShort,
  Zone,
} from '@keystone/rules';
import { IncentivePerson } from '../../../../data/incentive.repository';
import { depthWithGateText } from '../../depth-words';
import { countWords, CurveWords, revenueWords, Subject } from './incentive-words';

const SEAT: Record<IncentivePerson['seat'], string> = {
  manager: 'Manager',
  executive: 'Sales Executive',
  coordinator: 'Coordinator',
};

export interface IncentiveView {
  person: IncentivePerson;
  /** Why there is no graph, when there is none. */
  message: string | null;
  curve: Curve | null;
  words: CurveWords | null;
  sub: string;
  zone: Zone | null;
  depth: { cls: 'ok' | 'warn'; text: string } | null;
}

/** `monthText` is "Dec-26"; `isRunning` says "so far" rather than "in Dec-26". */
export function incentiveView(
  person: IncentivePerson,
  monthText: string,
  isRunning: boolean,
): IncentiveView {
  const label = person.designation || SEAT[person.seat];
  const when = isRunning ? 'so far' : `in ${monthText}`;
  const depth = depthOf(person.depthSnt, person.depthVisited);
  const gate = depth === null ? null : depthGate(depth, person.depthGate);
  const base = {
    person,
    curve: null,
    words: null,
    zone: null,
    sub: label,
    depth: gate
      ? {
          cls: gate.isOpen ? ('ok' as const) : ('warn' as const),
          text: `Depth ${depthWithGateText(depth!, gate)}`,
        }
      : null,
  };
  const result = personIncentive(person);
  if (!result.hasFigure)
    return { ...base, message: noFigureText(result.reason, person, monthText) };

  const subject: Subject =
    person.kind === 'pod' ? 'pod' : person.mine ? 'you' : { name: person.name };
  if (result.measure === 'points') {
    const levels = result.levels as CountLevels;
    const plan = person.countPlan!;
    const curve = countCurve(result.value, levels, plan);
    const points = `${result.value} ${result.value === 1 ? 'point' : 'points'}`;
    const prorated =
      person.share < 1
        ? ` · target x ${person.x} × ${Math.round(person.share * 100)}% of the month = ${levels.x}`
        : '';
    return {
      ...base,
      message: null,
      curve,
      words: countWords({ curve, levels, plan, subject }),
      zone: result.zone,
      sub: `${label} · ${points} ${when} · ${rupees(result.incentive)} earned ${when}${prorated}`,
    };
  }
  const levels = result.levels as RevenueLevels;
  const plan = person.revenuePlan!;
  const isPod = person.kind === 'pod';
  const split = isPod ? person.managers : 1;
  const curve = revenueCurve(result.value, levels, plan, split);
  const measure = isPod
    ? `pod brokerage ${rupeesShort(result.value)} ${when}`
    : `${rupeesShort(result.value)} brokerage closed ${when}`;
  return {
    ...base,
    message: null,
    curve,
    words: revenueWords({ curve, levels, plan, subject, isPod, fixed: person.fixed, split }),
    zone: result.zone,
    sub: `${label} · ${measure} · ${rupees(result.incentive)} earned ${when}`,
  };
}

function noFigureText(
  reason: NoIncentiveReason,
  person: IncentivePerson,
  monthText: string,
): string {
  switch (reason) {
    case 'no_plan':
      return 'No incentive plan: a closer who is not in Pod Pay earns no incentive from their closings; the deals count toward the pod.';
    case 'not_logged':
      return `Deals were not logged one by one in ${monthText}, so ${person.seat === 'coordinator' ? 'points' : 'own closings'} are not known for it.`;
    case 'no_x':
      return `No target x is set for ${person.mine ? 'you' : person.name} for ${monthText} yet, so there is no graph and the incentive is ₹0.`;
    case 'no_fixed':
      return 'No fixed pay is set for this month, so there are no levels yet.';
  }
}
