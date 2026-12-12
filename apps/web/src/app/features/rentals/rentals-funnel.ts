import { FunnelView, funnelView, Weekday, workingDaysLeft } from '@keystone/rules';
import { FunnelMonth } from '../../data/funnel.repository';
import { MonthSummary } from '../../data/rentals.repository';

/** The month's funnel worked out for a screen: Business and Home use the same figures (spec 12).
 *  "What it takes" only for the running month (RNT-FUN-006). */
export function viewOfFunnel(
  f: FunnelMonth,
  s: MonthSummary,
  runningMonth: string,
  today: string,
): FunnelView {
  const running = f.month === runningMonth;
  return funnelView({
    target: s.target,
    netPerDeal: s.planningNetPerDeal,
    benchmarks: f.benchmarks,
    depthGate: f.depthGate,
    team: f.team,
    rentedOwn: f.rentedOwn,
    agrRented: f.agrRented,
    unassigned: f.unassigned,
    coordinators: f.coordinators.map((c) => ({ ...c, id: c.rosterId })),
    shares: f.shares,
    workingDaysLeft: running ? workingDaysLeft(today, s.weeklyOff as Weekday[]) : null,
  });
}
