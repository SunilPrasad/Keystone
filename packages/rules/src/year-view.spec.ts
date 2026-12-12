import { describe, expect, it } from 'vitest';
import { budgetComparison, MonthFigures, yearView } from './year-view';

const fy = (brokerage: number[], target = 525000): MonthFigures[] =>
  [
    '2026-04',
    '2026-05',
    '2026-06',
    '2026-07',
    '2026-08',
    '2026-09',
    '2026-10',
    '2026-11',
    '2026-12',
    '2027-01',
    '2027-02',
    '2027-03',
  ].map((k, i) => ({
    month: `${k}-01`,
    brokerage: brokerage[i] ?? 0,
    target,
    hasData: (brokerage[i] ?? 0) > 0,
  }));

describe('yearView (Rentals Home, old renderHome)', () => {
  const months = fy([285000, 312000, 268000, 341000, 365000, 402000, 310000, 424000, 212000]);
  const v = yearView(months, '2026-12-01', '2026-12-10', [2]);

  it('RNT-TGT-006 month to date: target by pace over working days (Tuesday off)', () => {
    expect(v.isRunning).toBe(true);
    expect(v.month.workingDone).toBe(8);
    expect(v.month.workingTotal).toBe(26);
    expect(Math.round(v.month.target)).toBe(161538);
    expect(v.month.done).toBe(212000);
  });

  it('RNT-TGT-006 till date: closed months in full plus this month to date', () => {
    expect(Math.round(v.tillDate.target)).toBe(8 * 525000 + 161538);
    expect(v.tillDate.done).toBe(
      285000 + 312000 + 268000 + 341000 + 365000 + 402000 + 310000 + 424000 + 212000,
    );
  });

  it('RNT-TGT-006 closed months, FY target, run rate, required run rate and landing', () => {
    expect(v.closed.brokerage).toBe(2707000);
    expect(v.closed.target).toBe(8 * 525000);
    expect(v.closed.through).toBe('2026-11-01');
    expect(v.fyTarget).toBe(12 * 525000);
    expect(v.remaining).toBe(4);
    expect(Math.round(v.runRate)).toBe(Math.round((402000 + 310000 + 424000) / 3));
    expect(Math.round(v.requiredRunRate)).toBe(Math.round((6300000 - 2707000) / 4));
    expect(Math.round(v.fyLanding)).toBe(
      Math.round(2707000 + ((402000 + 310000 + 424000) / 3) * 4),
    );
  });

  it('RNT-TGT-006 cumulative actual stops at the chosen month', () => {
    expect(v.cumulative.actual[8]).toBe(v.tillDate.done);
    expect(v.cumulative.actual[9]).toBeNull();
    expect(v.cumulative.target[11]).toBe(6300000);
  });

  it('RNT-TGT-006 a past month uses its full target', () => {
    const p = yearView(months, '2026-11-01', '2026-12-10', [2]);
    expect(p.isRunning).toBe(false);
    expect(p.month.label).toBe('Month');
    expect(p.month.target).toBe(525000);
    expect(p.tillDate.target).toBe(8 * 525000);
  });
});

describe('budget comparison (RNT-TGT-007)', () => {
  it('RNT-TGT-007 month, closed months and financial-year budget', () => {
    const months = [
      { month: '2026-10-01', brokerage: 300000 },
      { month: '2026-11-01', brokerage: 350000 },
      { month: '2026-12-01', brokerage: 120000 },
    ];
    const budgets = new Map([
      ['2026-10-01', 280000],
      ['2026-11-01', 330000],
      ['2026-12-01', 400000],
    ]);
    expect(budgetComparison(months, budgets, '2026-12-01', '2026-12-01')).toEqual({
      monthBudget: 400000,
      closedBrokerage: 650000,
      closedBudget: 610000,
      fyBudget: 1010000,
    });
  });

  it('RNT-TGT-007 a month with no budget counts as 0', () => {
    const r = budgetComparison(
      [{ month: '2026-11-01', brokerage: 1 }],
      new Map(),
      '2026-11-01',
      '2026-12-01',
    );
    expect(r).toEqual({ monthBudget: 0, closedBrokerage: 1, closedBudget: 0, fyBudget: 0 });
  });
});
