import { describe, expect, it } from 'vitest';
import {
  monthsEnding,
  parseHours,
  propertyRates,
  SourcingEntry,
  sourcingCards,
  sourcingTotals,
} from './sourcing';

const DEC = '2026-12-01';
const entry = (over: Partial<SourcingEntry>): SourcingEntry => ({
  rosterId: 'se1',
  month: DEC,
  kind: 'agent',
  counts: {},
  ...over,
});

describe('sourcing (spec 15)', () => {
  it('RNT-SRC-002 visit rate from the sums, not an average of rates (AC-12.1)', () => {
    const totals = sourcingTotals(
      [
        entry({ kind: 'agent', counts: { propSourced: 10, visitedProps: 4 } }),
        entry({ kind: 'direct', counts: { propSourced: 2, visitedProps: 2 } }),
      ],
      [DEC],
    );
    const cards = sourcingCards(totals);
    expect(cards.sourced).toBe(12);
    expect(cards.visitRate).toBe(0.5);
    expect(cards.sourcedBy).toEqual({ agent: 10, direct: 2, others: 0 });
  });

  it("RNT-SRC-002 deals are on sourced properties only; clients' deals closed are not added", () => {
    const cards = sourcingCards(
      sourcingTotals(
        [
          entry({ counts: { propSourced: 5, deals: 1, hours: 4 } }),
          entry({ kind: 'client', counts: { clientsSourced: 4, dealClosed: 2, hours: 2 } }),
        ],
        [DEC],
      ),
    );
    expect(cards.deals).toBe(1);
    expect(cards.dealClosed).toBe(2);
    expect(cards.hours).toBe(6);
    expect(cards.hoursPerDeal).toBe(4);
    expect(cards.dealsPerTenSourced).toBe(2);
    expect(cards.hoursPerClient).toBe(0.5);
  });

  it('RNT-SRC-002 rates are null with nothing to divide by', () => {
    const cards = sourcingCards(sourcingTotals([], [DEC]));
    expect([cards.visitRate, cards.hoursPerDeal, cards.dealsPerTenSourced]).toEqual([
      null,
      null,
      null,
    ]);
    expect(
      propertyRates({
        meetings: 0,
        propSourced: 0,
        visitedProps: 0,
        clientVisits: 0,
        deals: 0,
        hours: 0,
      }).visitRate,
    ).toBeNull();
  });

  it('RNT-SRC-002 sums one person or everyone, over the chosen months only; hours do not drift', () => {
    const entries = [
      entry({ counts: { hours: 0.1 } }),
      entry({ counts: { hours: 0.2 } }),
      entry({ rosterId: 'se2', counts: { hours: 1 } }),
      entry({ month: '2026-11-01', counts: { hours: 5 } }),
    ];
    expect(sourcingTotals(entries, [DEC]).property.agent.team.hours).toBe(1.3);
    expect(sourcingTotals(entries, [DEC], 'se1').property.agent.team.hours).toBe(0.3);
    expect(
      sourcingTotals(entries, [DEC, '2026-11-01']).property.agent.byPerson.get('se1')?.hours,
    ).toBe(5.3);
  });

  it('RNT-SRC-001 hours: 1.5 or 1,5; one decimal at most; blank is 0', () => {
    expect([parseHours('2,5'), parseHours('2.5'), parseHours(''), parseHours('12')]).toEqual([
      2.5, 2.5, 0, 12,
    ]);
    expect([parseHours('2.55'), parseHours('abc'), parseHours('10000')]).toEqual([
      null,
      null,
      null,
    ]);
  });

  it('RNT-SRC-004 a 3-month span ending in January crosses the year', () => {
    expect(monthsEnding('2027-01-01', 3)).toEqual(['2026-11-01', '2026-12-01', '2027-01-01']);
    expect(monthsEnding('2026-12-01', 1)).toEqual(['2026-12-01']);
  });
});
