import { describe, expect, it } from 'vitest';
import {
  CountPlan,
  countIncentive,
  countLevels,
  countZone,
  incentiveCurve,
  revenueIncentive,
  revenueLevels,
  RevenuePlan,
  revenueZone,
} from './incentive';

const SE: RevenuePlan = {
  r1: 0.05,
  r2: 0.1,
  r3: 0.15,
  bonus: 5000,
  multiples: { threshold: 5, target: 7, excellent: 10 },
};
const SC: CountPlan = { t: 0.7, excl: 1.5, r1: 500, bonus: 5000, r2: 1000, r3: 1500 };

describe('revenue slab (R-4.1.6)', () => {
  it('SE on ₹25,000 fixed: the SRS worked example', () => {
    const lv = revenueLevels(25000, SE);
    expect(lv).toEqual({ threshold: 125000, target: 175000, excellent: 250000 });
    expect(revenueIncentive(125000, lv, SE)).toBe(0);
    expect(revenueIncentive(175000, lv, SE)).toBe(7500);
    expect(revenueIncentive(250000, lv, SE)).toBe(15000);
    expect(revenueIncentive(350000, lv, SE)).toBe(30000);
  });
  it('ASM on Pod Pay ₹35,000', () => {
    const lv = revenueLevels(35000, SE);
    expect(revenueIncentive(175000, lv, SE)).toBe(0);
    expect(revenueIncentive(245000, lv, SE)).toBe(8500);
    expect(revenueIncentive(350000, lv, SE)).toBe(19000);
    expect(revenueIncentive(450000, lv, SE)).toBe(34000);
  });
  it('no levels, no incentive', () => {
    expect(revenueIncentive(500000, revenueLevels(0, SE), SE)).toBe(0);
  });
  it('four zones; reaching Target is Good (D-032)', () => {
    const lv = revenueLevels(60000, SE);
    expect(revenueZone(290000, lv)).toBe('poor');
    expect(revenueZone(300000, lv)).toBe('needs_improvement');
    expect(revenueZone(420000, lv)).toBe('good');
    expect(revenueZone(600000, lv)).toBe('excellent');
  });
});

describe('count slab (R-4.5.3)', () => {
  it('x = 12 gives lo 8, hi 18 and the SRS amounts', () => {
    const lv = countLevels(12, 1, SC);
    expect(lv).toEqual({ lo: 8, x: 12, hi: 18 });
    expect([8, 9, 12, 16, 18, 20].map((n) => countIncentive(n, lv, SC))).toEqual([
      0, 500, 7000, 11000, 13000, 16000,
    ]);
  });
  it('x = 15 gives lo 10, hi 22', () => {
    const lv = countLevels(15, 1, SC);
    expect(lv).toEqual({ lo: 10, x: 15, hi: 22 });
    expect([10, 11, 14, 15, 16, 22, 24].map((n) => countIncentive(n, lv, SC))).toEqual([
      0, 500, 2000, 7500, 8500, 14500, 17500,
    ]);
  });
  it('a joiner on the 15th of a 31-day month: x 12 becomes 6.58 (D-017)', () => {
    expect(countLevels(12, 17 / 31, SC).x).toBe(6.58);
  });
  it('0.7 × 10 floors to 7, not 6', () => {
    expect(countLevels(10, 1, SC).lo).toBe(7);
  });
  it('no x: nil', () => {
    expect(countIncentive(20, countLevels(0, 1, SC), SC)).toBe(0);
  });
  it('zones: x itself is Good', () => {
    const lv = countLevels(12, 1, SC);
    expect([8, 9, 12, 18, 19].map((n) => countZone(n, lv))).toEqual([
      'poor',
      'needs_improvement',
      'good',
      'good',
      'excellent',
    ]);
  });
});

describe('the My incentive graph', () => {
  it('a manager with nothing closed yet: the old screenshot headline', () => {
    const lv = revenueLevels(75000, SE);
    const c = incentiveCurve({
      kind: 'pod',
      value: 0,
      subject: 'pod',
      revenue: { levels: lv, plan: SE, base: 75000, split: 1 },
    });
    expect(c.headline).toBe(
      'Pod is ₹3.75L from your incentive starting and ₹5.25L from Target (₹12,500)',
    );
    expect(c.arrow).toBe('₹3.75L more to your first ₹');
    expect(c.earned).toBe(0);
    expect(c.zone).toBe('poor');
    expect(c.footer).toBe(
      'Based on ₹75,000 pod fixed pay: 5% of brokerage from 5× to 7× · +₹5,000 at 7× · 10% from 7× to 10× · 15% above 10× · no cap',
    );
    expect(c.steps.map((s) => s.amount)).toEqual([12500, 35000]);
    expect(c.max).toBe(1050000);
    expect(c.bands.map((b) => b.zone)).toEqual(['poor', 'needs_improvement', 'good', 'excellent']);
  });
  it('fixed pay hidden: no figure in the footer or band caption', () => {
    const c = incentiveCurve({
      kind: 'pod',
      value: 0,
      subject: 'pod',
      revenue: { levels: revenueLevels(75000, SE), plan: SE, base: null, split: 1 },
    });
    expect(c.footer.startsWith('5% of brokerage')).toBe(true);
    expect(c.bands[2].caption).not.toContain('75,000');
  });
  it('two managers share the pod incentive equally', () => {
    const lv = revenueLevels(35000, SE);
    const c = incentiveCurve({
      kind: 'pod',
      value: 245000,
      subject: 'pod',
      revenue: { levels: lv, plan: SE, base: 35000, split: 2 },
    });
    expect(c.earned).toBe(4250);
    expect(c.footer).toContain('split equally between 2 managers');
  });
  it('an SE past Target', () => {
    const c = incentiveCurve({
      kind: 'revenue',
      value: 200000,
      subject: 'you',
      revenue: { levels: revenueLevels(25000, SE), plan: SE, base: 25000, split: 1 },
    });
    expect(c.headline).toBe('₹50k more to Excellent (₹15,000)');
    expect(c.earned).toBe(10000);
  });
  it('someone else between Threshold and Target', () => {
    const c = incentiveCurve({
      kind: 'revenue',
      value: 150000,
      subject: 'Priya',
      revenue: { levels: revenueLevels(25000, SE), plan: SE, base: 25000, split: 1 },
    });
    expect(c.headline).toBe('Priya is ₹25k from Target (₹7,500)');
    expect(c.arrow).toBe('₹25k more to Target');
  });
  it('a coordinator with 6 direct deals and 3 Release on x = 15: 15 points, ₹7,500', () => {
    const lv = countLevels(15, 1, SC);
    const c = incentiveCurve({
      kind: 'count',
      value: 15,
      subject: 'you',
      count: { levels: lv, plan: SC },
    });
    expect(c.earned).toBe(7500);
    expect(c.headline).toBe('7 points more to Excellent (₹14,500)');
  });
  it('a coordinator below the first rupee', () => {
    const c = incentiveCurve({
      kind: 'count',
      value: 3,
      subject: 'you',
      count: { levels: countLevels(12, 1, SC), plan: SC },
    });
    expect(c.headline).toBe('You are 6 points from your first ₹ and 9 points from Target (₹7,000)');
    expect(c.arrow).toBe('6 points more to your first ₹');
    expect(c.max).toBe(22);
    expect(
      c.footer.startsWith('₹500 per point above 8 · +₹5,000 at 12 · ₹1,000 per point up to 18'),
    ).toBe(true);
  });
  it('a coordinator with no x', () => {
    const c = incentiveCurve({
      kind: 'count',
      value: 3,
      subject: 'you',
      count: { levels: countLevels(0, 1, SC), plan: SC },
    });
    expect(c.headline).toBe('No target x is set for this month yet.');
    expect(c.earned).toBe(0);
    expect(c.arrow).toBe('');
  });
});
