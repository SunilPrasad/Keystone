import { describe, expect, it } from 'vitest';
import { postingsBalance, postingsRunway } from './postings';

describe('postings balance (RNT-FUN-009)', () => {
  it('RNT-FUN-009 opening 60, used 15 → 45; next month 45 + 20 added − 18 used = 47 (AC-10.1)', () => {
    const b = postingsBalance([
      { month: '2026-11-01', opening: 60, added: 0, used: 15 },
      { month: '2026-12-01', opening: null, added: 20, used: 18 },
    ]);
    expect(b.map((m) => [m.opening, m.added, m.used, m.closing])).toEqual([
      [60, 0, 15, 45],
      [45, 20, 18, 47],
    ]);
  });

  it('RNT-FUN-009 a month with no postings entered counts as 0 used and says so', () => {
    const b = postingsBalance([
      { month: '2026-11-01', opening: 60, added: 0, used: null },
      { month: '2026-12-01', opening: null, added: 5, used: 10 },
    ]);
    expect(b[0]).toMatchObject({ used: 0, usedEntered: false, closing: 60 });
    expect(b[1]).toMatchObject({ opening: 60, closing: 55, usedEntered: true });
  });

  it('RNT-FUN-009 only the first month opening counts; later months open on the previous closing (AC-10.2)', () => {
    const b = postingsBalance([
      { month: '2026-11-01', opening: 60, added: 0, used: 15 },
      { month: '2026-12-01', opening: 999, added: 0, used: 0 },
    ]);
    expect(b[1].opening).toBe(45);
  });

  it('RNT-FUN-009 no balance until an opening is typed', () => {
    expect(postingsBalance([])).toEqual([]);
    expect(postingsBalance([{ month: '2026-12-01', opening: null, added: 20, used: 3 }])).toEqual(
      [],
    );
  });
});

describe('postings runway (D-021)', () => {
  const months = (closings: [number, number][]) =>
    postingsBalance(
      closings.map(([added, used], i) => ({
        month: `2026-${String(9 + i).padStart(2, '0')}-01`,
        opening: i ? null : 100,
        added,
        used,
      })),
    );

  it('RNT-FUN-009 closing 20 at a planned 29 a month → 0.7 months, flagged low', () => {
    const b = postingsBalance([{ month: '2026-12-01', opening: 49, added: 0, used: 29 }]);
    expect(postingsRunway(b, 29)).toEqual({ months: 0.7, pace: 29, basis: 'plan', low: true });
  });

  it('RNT-FUN-009 with no plan, goes by the last 3 months average use', () => {
    const b = months([
      [0, 10],
      [0, 20],
      [0, 30],
      [0, 10],
    ]); // closings 90, 70, 40, 30; last 3 used 20, 30, 10
    expect(postingsRunway(b, null)).toEqual({
      months: 1.5,
      pace: 20,
      basis: 'average',
      low: false,
    });
  });

  it('RNT-FUN-009 no pace at all → no runway, not low', () => {
    const b = postingsBalance([{ month: '2026-12-01', opening: 40, added: 0, used: null }]);
    expect(postingsRunway(b, 0)).toEqual({ months: null, pace: 0, basis: null, low: false });
    expect(postingsRunway([], 29).months).toBeNull();
  });

  it('RNT-FUN-009 a balance below zero lasts 0 months', () => {
    const b = postingsBalance([{ month: '2026-12-01', opening: 5, added: 0, used: 12 }]);
    expect(b[0].closing).toBe(-7);
    expect(postingsRunway(b, 29)).toMatchObject({ months: 0, low: true });
  });
});
