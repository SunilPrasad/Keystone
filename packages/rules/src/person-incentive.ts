/**
 * One person's incentive for a month (RNT-INC-001 to RNT-INC-003), worked out once and read by
 * Home, the Incentives tab and Payroll (SRS B-08). It says why there is none when there is none.
 */
import {
  CountLevels,
  countIncentive,
  countLevels,
  CountPlan,
  countZone,
  RevenueLevels,
  revenueIncentive,
  revenueLevels,
  RevenuePlan,
  revenueZone,
} from './incentive';
import { Zone } from './rentals';

export type PayKind = 'pod' | 'revenue' | 'count' | 'none';

export interface PersonIncentiveInput {
  kind: PayKind;
  /** Brokerage (₹) or points; null before deal logging started. */
  value: number | null;
  /** Days on the roster ÷ days in the month (prorates a coordinator's x, D-017). */
  share: number;
  /** A coordinator's monthly target x; null when none is set. */
  x: number | null;
  /** F for the levels: own fixed (Sales Executive) or Pod Pay (Manager). */
  base: number | null;
  /** Managers in Pod Pay, who share the pod incentive equally. */
  managers: number;
  revenuePlan: RevenuePlan | null;
  countPlan: CountPlan | null;
}

/** Why a person has no incentive figure this month. */
export type NoIncentiveReason = 'no_plan' | 'not_logged' | 'no_x' | 'no_fixed';

export type PersonIncentive =
  | { hasFigure: false; reason: NoIncentiveReason; incentive: 0 }
  | {
      hasFigure: true;
      measure: 'rupees' | 'points';
      value: number;
      levels: RevenueLevels | CountLevels;
      zone: Zone;
      /** Whole rupees. */
      incentive: number;
    };

export function personIncentive(input: PersonIncentiveInput): PersonIncentive {
  const none = (reason: NoIncentiveReason) => ({
    hasFigure: false as const,
    reason,
    incentive: 0 as const,
  });
  if (input.kind === 'none') return none('no_plan');
  if (input.value === null) return none('not_logged');
  if (input.kind === 'count') {
    if (!(input.x && input.x > 0) || !input.countPlan) return none('no_x');
    const levels = countLevels(input.x, input.share, input.countPlan);
    return {
      hasFigure: true,
      measure: 'points',
      value: input.value,
      levels,
      zone: countZone(input.value, levels),
      incentive: Math.round(countIncentive(input.value, levels, input.countPlan)),
    };
  }
  if (!(input.base && input.base > 0) || !input.revenuePlan) return none('no_fixed');
  const levels = revenueLevels(input.base, input.revenuePlan);
  const split = input.kind === 'pod' ? Math.max(1, input.managers) : 1;
  return {
    hasFigure: true,
    measure: 'rupees',
    value: input.value,
    levels,
    zone: revenueZone(input.value, levels),
    incentive: Math.round(revenueIncentive(input.value, levels, input.revenuePlan) / split),
  };
}
