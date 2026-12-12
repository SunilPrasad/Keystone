import { describe, expect, it } from 'vitest';
import {
  CloserMonthFigures,
  closerMonthRows,
  closerYearTotals,
  neededPerMonth,
} from './closer-year';

const month = (over: Partial<CloserMonthFigures> & { month: string }): CloserMonthFigures => ({
  target: 0,
  booked: null,
  collected: null,
  deals: null,
  fixed: null,
  ...over,
});
/** Old app tests/se_home/pace.test.js: Rohan joined in November, Aniket in September. */
const rohan = [
  month({ month: '2026-11-01', target: 210000, booked: 180000, collected: 120000, deals: 6 }),
  ...['2026-12-01', '2027-01-01', '2027-02-01', '2027-03-01'].map((m) =>
    month({ month: m, target: 210000 }),
  ),
];
const aniket = [
  month({ month: '2026-09-01', target: 200000, booked: 0 }),
  month({ month: '2026-10-01', target: 200000, booked: 0 }),
  month({ month: '2026-11-01', target: 200000, booked: 595000, collected: 200000 }),
  ...['2026-12-01', '2027-01-01', '2027-02-01', '2027-03-01'].map((m) =>
    month({ month: m, target: 200000 }),
  ),
];

describe("a closer's year (spec 17)", () => {
  it('RNT-HOME-004 Rohan: FY target ₹10.5L, 4 months left, needs ₹2.18L a month', () => {
    const needed = neededPerMonth(rohan, '2026-11-01');
    expect(needed.fyTarget).toBe(1050000);
    expect(needed.monthsLeft).toBe(4);
    expect(Math.round(needed.perMonth! / 1000)).toBe(218);
  });

  it('RNT-HOME-004 Aniket: FY target ₹14L, needs ₹2.01L a month', () => {
    const needed = neededPerMonth(aniket, '2026-11-01');
    expect(needed.fyTarget).toBe(1400000);
    expect(Math.round(needed.perMonth! / 1000)).toBe(201);
  });

  it('RNT-HOME-004 no month left: no needed-per-month', () => {
    expect(
      neededPerMonth([month({ month: '2027-03-01', target: 1, booked: 0 })], '2027-03-01').perMonth,
    ).toBeNull();
  });

  it('RNT-HOME-007 a future month shows only its fixed and target', () => {
    const rows = closerMonthRows(
      [
        { ...rohan[0], fixed: 30000 },
        { ...rohan[1], fixed: 30000, booked: 5 },
      ],
      '2026-11-01',
    );
    expect(rows[0]).toMatchObject({ variance: -30000, percentOfTarget: 86, deals: 6 });
    expect(rows[1]).toMatchObject({ isFuture: true, fixed: 30000, target: 210000, booked: null });
  });

  it('RNT-HOME-007 the year so far counts started months only', () => {
    const totals = closerYearTotals(closerMonthRows(aniket, '2026-11-01'));
    expect(totals).toEqual({
      target: 600000,
      booked: 595000,
      collected: 200000,
      deals: 0,
      variance: -5000,
      percentOfTarget: 99,
    });
  });
});
