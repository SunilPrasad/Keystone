import { describe, expect, it } from 'vitest';
import {
  countIncentive,
  countLevels,
  countZone,
  revenueIncentive,
  revenueLevels,
  revenueZone,
} from './incentive';
import { COORDINATOR_PLAN as SC, POD_PLAN as SE } from './testing/plans';

describe('revenue slab (R-4.1.6)', () => {
  it('RNT-INC-002 a Sales Executive on ₹25,000 fixed: the SRS worked example', () => {
    const lv = revenueLevels(25000, SE);
    expect(lv).toEqual({ threshold: 125000, target: 175000, excellent: 250000 });
    expect(revenueIncentive(125000, lv, SE)).toBe(0);
    expect(revenueIncentive(175000, lv, SE)).toBe(7500);
    expect(revenueIncentive(250000, lv, SE)).toBe(15000);
    expect(revenueIncentive(350000, lv, SE)).toBe(30000);
  });
  it('RNT-INC-002 a Manager on Pod Pay ₹35,000', () => {
    const lv = revenueLevels(35000, SE);
    expect(revenueIncentive(175000, lv, SE)).toBe(0);
    expect(revenueIncentive(245000, lv, SE)).toBe(8500);
    expect(revenueIncentive(350000, lv, SE)).toBe(19000);
    expect(revenueIncentive(450000, lv, SE)).toBe(34000);
  });
  it('RNT-INC-002 no levels, no incentive', () => {
    expect(revenueIncentive(500000, revenueLevels(0, SE), SE)).toBe(0);
  });
  it('RNT-INC-002 four zones; reaching Target is Good (D-032)', () => {
    const lv = revenueLevels(60000, SE);
    expect(revenueZone(290000, lv)).toBe('poor');
    expect(revenueZone(300000, lv)).toBe('needs_improvement');
    expect(revenueZone(420000, lv)).toBe('good');
    expect(revenueZone(600000, lv)).toBe('excellent');
  });
});

describe('count slab (R-4.5.3)', () => {
  it('RNT-INC-003 x = 12 gives lo 8, hi 18 and the SRS amounts', () => {
    const lv = countLevels(12, 1, SC);
    expect(lv).toEqual({ lo: 8, x: 12, hi: 18 });
    expect([8, 9, 12, 16, 18, 20].map((n) => countIncentive(n, lv, SC))).toEqual([
      0, 500, 7000, 11000, 13000, 16000,
    ]);
  });
  it('RNT-INC-003 x = 15 gives lo 10, hi 22', () => {
    const lv = countLevels(15, 1, SC);
    expect(lv).toEqual({ lo: 10, x: 15, hi: 22 });
    expect([10, 11, 14, 15, 16, 22, 24].map((n) => countIncentive(n, lv, SC))).toEqual([
      0, 500, 2000, 7500, 8500, 14500, 17500,
    ]);
  });
  it('RNT-INC-003 a joiner on the 15th of a 31-day month: x 12 becomes 6.58 (D-017)', () => {
    expect(countLevels(12, 17 / 31, SC).x).toBe(6.58);
  });
  it('RNT-INC-003 0.7 × 10 floors to 7, not 6', () => {
    expect(countLevels(10, 1, SC).lo).toBe(7);
  });
  it('RNT-INC-003 no x: nil', () => {
    expect(countIncentive(20, countLevels(0, 1, SC), SC)).toBe(0);
  });
  it('RNT-INC-003 zones: x itself is Good', () => {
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
