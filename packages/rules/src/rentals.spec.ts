import { describe, expect, it } from 'vitest';
import {
  dealTotals,
  financialYearMonths,
  isDelayed,
  isOnRosterInMonth,
  isOnRosterOn,
  monthBounds,
  netOf,
  stillNeeded,
  workingDaysLeft,
} from './rentals';

describe('Rentals rules', () => {
  it('RNT-TGT-007 still needed and deals', () => {
    expect(stillNeeded(420000, 300000, 20000)).toEqual({ amount: 120000, deals: 6 });
    expect(stillNeeded(420000, 500000, 20000)).toEqual({ amount: 0, deals: 0 });
  });

  it('RNT-TGT-007 working days left after today', () => {
    expect(workingDaysLeft('2026-12-10', [2])).toBe(18); // 26 − 8
  });

  it('RNT-DEAL-002 net = gross × share', () => {
    expect(netOf(40000, 0.5)).toBe(20000);
    expect(netOf(40000, 0.6)).toBe(24000);
  });

  it('RNT-DEAL-005 delayed deals', () => {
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

  it('PLT-019 financial-year months', () => {
    expect(financialYearMonths('2026-12-01', 4, '2026-12-01')).toHaveLength(9); // Apr–Dec
    expect(financialYearMonths('2027-02-01', 4, '2027-02-01').at(-1)).toBe('2027-02-01');
    expect(financialYearMonths('2027-02-01', 4, '2027-02-01')[0]).toBe('2026-04-01');
  });
});

describe('roster dates (RNT-OV-004, RNT-OV-005)', () => {
  const meera = { joinedOn: '2026-04-15', leftOn: '2026-11-10' };

  it('RNT-OV-005 month bounds, including February and December', () => {
    expect(monthBounds('2026-02-14')).toEqual({ first: '2026-02-01', last: '2026-02-28' });
    expect(monthBounds('2026-12-31')).toEqual({ first: '2026-12-01', last: '2026-12-31' });
  });

  it('RNT-OV-004 on the roster from the joining day to the leaving day', () => {
    expect(isOnRosterOn(meera, '2026-04-14')).toBe(false);
    expect(isOnRosterOn(meera, '2026-04-15')).toBe(true);
    expect(isOnRosterOn(meera, '2026-11-10')).toBe(true);
    expect(isOnRosterOn(meera, '2026-11-11')).toBe(false);
    expect(isOnRosterOn({ joinedOn: '2026-04-01', leftOn: null }, '2030-01-01')).toBe(true);
  });

  it('RNT-OV-005 in the month when on the roster for any day of it', () => {
    expect(isOnRosterInMonth(meera, '2026-04-01')).toBe(true);
    expect(isOnRosterInMonth(meera, '2026-11-30')).toBe(true);
    expect(isOnRosterInMonth(meera, '2026-03-31')).toBe(false);
    expect(isOnRosterInMonth(meera, '2026-12-01')).toBe(false);
  });
});

describe('deal totals (RNT-DEAL-008)', () => {
  it('RNT-DEAL-008 net, collected, still to collect and delayed', () => {
    const base = { maintenanceDone: '2026-12-01', paperworkDone: '2026-12-01' };
    const deals = [
      { ...base, net: 40000, status: 'collected' as const, moveIn: '2026-12-02' },
      { ...base, net: 30000, status: 'open' as const, moveIn: '2026-12-05' }, // move-in passed
      { ...base, net: 20000, status: 'open' as const, moveIn: '2026-12-30' },
    ];
    expect(dealTotals(deals, '2026-12-10', 3)).toEqual({
      count: 3,
      net: 90000,
      collected: 40000,
      open: 50000,
      delayed: 1,
    });
  });
});
