import { describe, expect, it } from 'vitest';
import { financialYearMonths, isDelayed, netOf, stillNeeded, workingDaysLeft } from './rentals';

describe('Rentals rules', () => {
  it('still needed and deals (RNT-TGT-007)', () => {
    expect(stillNeeded(420000, 300000, 20000)).toEqual({ amount: 120000, deals: 6 });
    expect(stillNeeded(420000, 500000, 20000)).toEqual({ amount: 0, deals: 0 });
  });

  it('working days left after today', () => {
    expect(workingDaysLeft('2026-12-10', [2])).toBe(18); // 26 − 8
  });

  it('net = gross × share (RNT-DEAL-002)', () => {
    expect(netOf(40000, 0.5)).toBe(20000);
    expect(netOf(40000, 0.6)).toBe(24000);
  });

  it('delayed deals (RNT-DEAL-005)', () => {
    const open = { status: 'open' as const, maintenanceDone: '2026-12-01', paperworkDone: null };
    expect(isDelayed({ ...open, moveIn: '2026-12-12' }, '2026-12-10', 3)).toBe(true); // 2 days, paperwork not done
    expect(isDelayed({ ...open, moveIn: '2026-12-20' }, '2026-12-10', 3)).toBe(false);
    expect(
      isDelayed({ ...open, moveIn: '2026-12-08', paperworkDone: '2026-12-01' }, '2026-12-10', 3),
    ).toBe(true); // passed
    expect(isDelayed({ ...open, status: 'collected', moveIn: '2026-12-08' }, '2026-12-10', 3)).toBe(
      false,
    );
  });

  it('financial-year months', () => {
    expect(financialYearMonths('2026-12-01', 4, '2026-12-01')).toHaveLength(9); // Apr–Dec
    expect(financialYearMonths('2027-02-01', 4, '2027-02-01').at(-1)).toBe('2027-02-01');
    expect(financialYearMonths('2027-02-01', 4, '2027-02-01')[0]).toBe('2026-04-01');
  });
});
