/**
 * The Help tab's pay terms in words (SRS §3.14), from the plans in force, so the page never
 * holds a rate of its own (CFG-005).
 */
import { CountPlan, RevenuePlan, rupees } from '@keystone/rules';

const percent = (rate: number) => `${Math.round(rate * 1000) / 10}%`;

export function revenuePlanWords(plan: RevenuePlan, base: string): string {
  const m = plan.multiples;
  return (
    `Levels are multiples of ${base}: Threshold ${m.threshold}×, Target ${m.target}×, Excellent ${m.excellent}×. ` +
    `Nothing below Threshold; ${percent(plan.r1)} of brokerage from Threshold to Target; ` +
    `+${rupees(plan.bonus)} on reaching Target; ${percent(plan.r2)} from Target to Excellent; ` +
    `${percent(plan.r3)} above Excellent. No cap.`
  );
}

export function countPlanWords(plan: CountPlan): string {
  const points = plan.points
    ? ` Points per deal: ${Object.entries(plan.points)
        .map(([type, value]) => `${type} ${value}`)
        .join(', ')}.`
    : '';
  return (
    `Levels come from the monthly target x set by an admin: first rupee above ${plan.t} × x, ` +
    `Target at x, Excellent at ${plan.excl} × x (x is prorated for part of a month). ` +
    `${rupees(plan.r1)} a point from the first level to x; +${rupees(plan.bonus)} at x; ` +
    `${rupees(plan.r2)} a point up to Excellent; ${rupees(plan.r3)} a point above. No cap.${points}`
  );
}
