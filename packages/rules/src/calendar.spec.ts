import { describe, expect, it } from 'vitest';
import { paceToDate, workingDaysElapsed, workingDaysInMonth, type Weekday } from './calendar';

const TUESDAY: Weekday[] = [2];

describe('CFG-003 / SRS R-4.7 working days and pace', () => {
  it('PLT-017 December 2026 with Tuesdays off has 26 working days', () => {
    expect(workingDaysInMonth('2026-12-10', TUESDAY)).toBe(26);
  });

  it('PLT-017 on 10-Dec-2026, 8 working days have passed', () => {
    expect(workingDaysElapsed('2026-12-10', TUESDAY)).toBe(8);
  });

  it('PLT-017 AC-7.1 pace on a ₹5,25,000 target on 10-Dec-2026 is ₹1,61,538', () => {
    expect(Math.round(paceToDate(525000, '2026-12-10', TUESDAY))).toBe(161538);
  });

  it('PLT-017 a month with no working days gives zero pace instead of dividing by zero', () => {
    expect(paceToDate(100, '2026-12-10', [0, 1, 2, 3, 4, 5, 6])).toBe(0);
  });
});
