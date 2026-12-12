import { countCurve, countLevels, revenueCurve, revenueLevels } from '@keystone/rules';
import { COUNT_PLAN, REVENUE_PLAN } from '../../../../testing/fake-incentive';
import { countWords, revenueWords, RevenueWordsInput } from './incentive-words';

const COORDINATOR = { ...COUNT_PLAN, points: undefined };

function revenue(value: number, fixed: number, over: Partial<RevenueWordsInput> = {}) {
  const levels = revenueLevels(fixed, REVENUE_PLAN);
  const split = over.split ?? 1;
  return revenueWords({
    curve: revenueCurve(value, levels, REVENUE_PLAN, split),
    levels,
    plan: REVENUE_PLAN,
    subject: 'you',
    isPod: false,
    fixed,
    split,
    ...over,
  });
}
function count(value: number, x: number) {
  const levels = countLevels(x, 1, COORDINATOR);
  return countWords({
    curve: countCurve(value, levels, COORDINATOR),
    levels,
    plan: COORDINATOR,
    subject: 'you',
  });
}

describe('the words of the My incentive graph (RNT-INC-006)', () => {
  it('RNT-INC-006 a manager with nothing closed yet: the old screenshot wording', () => {
    const words = revenue(0, 75000, { subject: 'pod', isPod: true });
    expect(words.headline).toBe(
      'Pod is ₹3.75L from your incentive starting and ₹5.25L from Target (₹12,500)',
    );
    expect(words.arrow).toBe('₹3.75L more to your first ₹');
    expect(words.footer).toBe(
      'Based on ₹75,000 pod fixed pay: 5% of brokerage from 5× to 7× · +₹5,000 at 7× · 10% from 7× to 10× · 15% above 10× · no cap',
    );
  });

  it('RNT-INC-006 fixed pay hidden: no figure in the footer or band caption', () => {
    const words = revenue(0, 75000, { subject: 'pod', isPod: true, fixed: null });
    expect(words.footer.startsWith('5% of brokerage')).toBe(true);
    expect(words.captions[2]).not.toContain('75,000');
  });

  it('RNT-INC-002 two managers: the footer says the pod incentive is split', () => {
    expect(revenue(245000, 35000, { isPod: true, split: 2 }).footer).toContain(
      'split equally between 2 managers',
    );
  });

  it('RNT-INC-006 a Sales Executive past Target', () => {
    expect(revenue(200000, 25000).headline).toBe('₹50k more to Excellent (₹15,000)');
  });

  it('RNT-INC-006 someone else between Threshold and Target', () => {
    const words = revenue(150000, 25000, { subject: { name: 'Priya' } });
    expect(words.headline).toBe('Priya is ₹25k from Target (₹7,500)');
    expect(words.arrow).toBe('₹25k more to Target');
  });

  it('RNT-INC-006 a coordinator with 15 points on x = 15', () => {
    expect(count(15, 15).headline).toBe('7 points more to Excellent (₹14,500)');
  });

  it('RNT-INC-006 a coordinator below the first rupee', () => {
    const words = count(3, 12);
    expect(words.headline).toBe(
      'You are 6 points from your first ₹ and 9 points from Target (₹7,000)',
    );
    expect(words.arrow).toBe('6 points more to your first ₹');
    expect(
      words.footer.startsWith('₹500 per point above 8 · +₹5,000 at 12 · ₹1,000 per point up to 18'),
    ).toBe(true);
  });

  it('RNT-INC-006 a coordinator with no x: no headline figure and no arrow', () => {
    const words = count(3, 0);
    expect(words.headline).toBe('No target x is set for this month yet.');
    expect(words.arrow).toBe('');
  });
});
