/**
 * The rows of the Incentives and Payroll tabs: each person's incentive from @keystone/rules
 * (personIncentive, worked out once, SRS B-08) with the words a reader needs.
 */
import {
  CountLevels,
  depthGate,
  depthOf,
  NoIncentiveReason,
  personIncentive,
  RevenueLevels,
  rupeesShort,
  Zone,
} from '@keystone/rules';
import { IncentivePerson } from '../../../data/incentive.repository';
import { depthWithGateText } from '../depth-words';

export interface IncentiveRow {
  person: IncentivePerson;
  plan: string;
  /** "₹1.25L / ₹1.75L / ₹2.5L" or "8 / 12 / 18 points"; empty with no figure. */
  levels: string;
  /** "₹1.6L" or "11 points"; empty before deal logging. */
  measure: string;
  zone: Zone | null;
  incentive: number;
  /** Why there is no figure, in words; null when there is one. */
  note: string | null;
  depth: { isOpen: boolean; text: string } | null;
}

const PLAN: Record<IncentivePerson['kind'], string> = {
  pod: 'Pod slab',
  revenue: 'Revenue slab',
  count: 'Count slab',
  none: 'No incentive',
};

const NO_FIGURE: Record<NoIncentiveReason, string> = {
  no_plan: 'Not in Pod Pay: closings count to the pod (D-022)',
  not_logged: 'Deals were not logged one by one this month',
  no_x: 'No target x set',
  no_fixed: 'No fixed pay set',
};

export function incentiveRow(person: IncentivePerson): IncentiveRow {
  const result = personIncentive(person);
  const depth = depthOf(person.depthSnt, person.depthVisited);
  const gate = depth === null ? null : depthGate(depth, person.depthGate);
  const base = {
    person,
    plan:
      PLAN[person.kind] +
      (person.kind === 'pod' && person.managers > 1 ? ` ÷ ${person.managers}` : ''),
    depth: gate ? { isOpen: gate.isOpen, text: depthWithGateText(depth!, gate) } : null,
  };
  if (!result.hasFigure) {
    return {
      ...base,
      levels: '',
      measure: '',
      zone: null,
      incentive: 0,
      note: NO_FIGURE[result.reason],
    };
  }
  const isPoints = result.measure === 'points';
  const levels = isPoints
    ? (({ lo, x, hi }: CountLevels) => `${lo} / ${x} / ${hi} points`)(result.levels as CountLevels)
    : (({ threshold, target, excellent }: RevenueLevels) =>
        [threshold, target, excellent].map(rupeesShort).join(' / '))(
        result.levels as RevenueLevels,
      );
  return {
    ...base,
    levels,
    measure: isPoints ? `${result.value} points` : rupeesShort(result.value),
    zone: result.zone,
    incentive: result.incentive,
    note: null,
  };
}
