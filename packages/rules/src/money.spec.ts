import { describe, expect, it } from 'vitest';
import { parseRupees, rupees, rupeesShort } from './money';

describe('money (CFG-002)', () => {
  it('PLT-018 shows full amounts with Indian grouping', () => {
    expect(rupees(525000)).toBe('₹5,25,000');
    expect(rupees(-22000)).toBe('−₹22,000');
    expect(rupees(0)).toBe('₹0');
  });
  it('PLT-018 shows short amounts', () => {
    expect(rupeesShort(525000)).toBe('₹5.25L');
    expect(rupeesShort(25000)).toBe('₹25k');
    expect(rupeesShort(12000000)).toBe('₹1.2Cr');
    expect(rupeesShort(900)).toBe('₹900');
    expect(rupeesShort(-22000)).toBe('−₹22k');
  });
  it('PLT-018 reads typed amounts', () => {
    expect(parseRupees('25,000')).toBe(25000);
    expect(parseRupees('25k')).toBe(25000);
    expect(parseRupees('1L')).toBe(100000);
    expect(parseRupees('1.2Cr')).toBe(12000000);
    expect(parseRupees('₹40,000')).toBe(40000);
    expect(parseRupees('abc')).toBeNull();
    expect(parseRupees('')).toBeNull();
  });
});
