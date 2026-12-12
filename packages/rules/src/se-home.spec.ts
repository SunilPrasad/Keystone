import { describe, expect, it } from 'vitest';
import { RevenuePlan, revenueLevels } from './incentive';
import { doNext, DoNextInput, moneyPace, nextRevenueStep } from './se-home';

const SE: RevenuePlan = {
  r1: 0.05,
  r2: 0.1,
  r3: 0.15,
  bonus: 5000,
  multiples: { threshold: 5, target: 7, excellent: 10 },
};
const onPace: DoNextInput = {
  isRunningMonth: true,
  visits: { done: 12, expected: 11, target: 36 },
  offers: { done: 11, expected: 11, target: 36 },
  deals: { done: 9, expected: 8, target: 27 },
  hotProspects: { now: 12, minimum: 10 },
  activeOffers: { now: 3, minimum: 2 },
  depth: { value: 6, gate: 5 },
  nextStep: null,
};

describe('closer Home (spec 17, SRS §3.4)', () => {
  it('Do next picks the largest shortfall', () => {
    const result = doNext({
      ...onPace,
      offers: { done: 4, expected: 11, target: 36 },
      hotProspects: { now: 8, minimum: 10 },
    });
    expect(result.items.map((i) => i.key)).toEqual(['offers', 'hot']);
    expect(result.items[0]).toMatchObject({ gap: 7 });
  });

  it('Do next breaks a tie by the priority order: offers before visits', () => {
    const result = doNext({
      ...onPace,
      visits: { done: 5, expected: 10, target: 30 },
      offers: { done: 5, expected: 10, target: 30 },
    });
    expect(result.items.map((i) => i.key)).toEqual(['offers', 'visits']);
  });

  it('Do next is hidden outside the running month, and empty when on pace', () => {
    expect(doNext({ ...onPace, isRunningMonth: false }).isShown).toBe(false);
    expect(doNext(onPace)).toEqual({ isShown: true, items: [] });
  });

  it('Do next suggests a brokerage step only when it is near (within 25%)', () => {
    const levels = revenueLevels(25000, SE);
    const near = nextRevenueStep(150000, levels, SE);
    expect(near).toEqual({ level: 'target', at: 175000, gap: 25000, amount: 7500 });
    expect(doNext({ ...onPace, nextStep: near }).items.map((i) => i.key)).toEqual(['brokerage']);
    const far = nextRevenueStep(50000, levels, SE);
    expect(doNext({ ...onPace, nextStep: far }).items).toEqual([]);
  });

  it('Money: ₹2.02L target to date and ₹1.8L booked is 89% of pace (SRS worked example)', () => {
    const money = moneyPace(202000, 180000, 1, 20000);
    expect(money.percentOfPace).toBe(89);
    expect(money.vsPace).toBe(-22000);
    expect(money.dealsBehind).toBe(2);
  });
});
