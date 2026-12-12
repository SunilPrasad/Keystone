/** Test data for the rules' specs: the LHS default plans of spec 16 (RNT-INC-001). Tests only. */
import { CountPlan, RevenuePlan } from '../incentive';

/** The pod plan: Manager and Sales Executive (5% / +₹5,000 / 10% / 15% at 5×, 7×, 10×). */
export const POD_PLAN: RevenuePlan = {
  r1: 0.05,
  r2: 0.1,
  r3: 0.15,
  bonus: 5000,
  multiples: { threshold: 5, target: 7, excellent: 10 },
};

/** The coordinator's count plan, without points per deal type. */
export const COORDINATOR_PLAN: CountPlan = {
  t: 0.7,
  excl: 1.5,
  r1: 500,
  bonus: 5000,
  r2: 1000,
  r3: 1500,
};
