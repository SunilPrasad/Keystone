import { describe, expect, it } from 'vitest';
import { closerStanding, expectedBy } from './closer-stand';

const base = {
  plan: { visited: 15, offers: 14, deals: 11 },
  depthGate: 5,
  minimums: { activeOffers: 2, hotProspects: 10 },
  deals: 0,
  fraction: 10 / 26,
};

describe('Where X stands (RNT-HOME-001, SRS §3.4)', () => {
  it('RNT-HOME-001 AC-7.2: visits target 15, 20 done against 14 expected is +6; 7 offers against 14 is −7', () => {
    const standing = closerStanding({
      ...base,
      fraction: 14 / 15,
      plan: { visited: 15, offers: 15, deals: 11 },
      counts: { visited: 20, snt: 100, offers: 7, activeOffers: 2, hotProspects: 10 },
    });
    expect(standing.visited).toMatchObject({ done: 20, expected: 14, gap: 6, state: 'ok' });
    expect(standing.offers).toMatchObject({ gap: -7, state: 'bad' });
  });

  it('RNT-HOME-001 nothing typed yet: blank counts, deals still against pace', () => {
    const standing = closerStanding({
      ...base,
      plan: { visited: 36, offers: 36, deals: 27 },
      counts: null,
    });
    expect(standing.visited).toMatchObject({ done: null, target: 36, gap: null, state: '' });
    expect(standing.depth.state).toBe('na');
    expect(standing.deals).toMatchObject({ done: 0, expected: 10, gap: -10, state: 'bad' });
  });

  it('RNT-HOME-001 depth below the gate is amber, never red (D-020)', () => {
    const standing = closerStanding({
      ...base,
      counts: { visited: 10, snt: 42, offers: 5, activeOffers: 1, hotProspects: 12 },
    });
    expect(standing.depth).toMatchObject({ value: 4.2, state: 'warn' });
    expect(standing.activeOffers).toEqual({ now: 1, minimum: 2, state: 'warn' });
    expect(standing.hotProspects.state).toBe('ok');
  });

  it('RNT-HOME-001 a past month compares with the month target', () => {
    const standing = closerStanding({
      ...base,
      fraction: 1,
      deals: 12,
      counts: { visited: 15, snt: 80, offers: 14, activeOffers: 2, hotProspects: 10 },
    });
    expect(standing.deals).toMatchObject({ expected: 11, gap: 1, state: 'ok' });
  });

  it('RNT-HOME-001 no target (not in Pod Pay): grey', () => {
    const standing = closerStanding({
      ...base,
      plan: { visited: 0, offers: 0, deals: 0 },
      deals: 2,
      counts: null,
    });
    expect(standing.visited.state).toBe('na');
    expect(standing.deals).toMatchObject({ done: 2, state: 'na' });
  });

  it('RNT-HOME-001 before deal logging the deals figure is grey', () => {
    expect(closerStanding({ ...base, deals: null, counts: null }).deals.state).toBe('na');
  });

  it('RNT-HOME-001 expected by today rounds the month target × working days gone', () => {
    expect(expectedBy(27, 10 / 26)).toBe(10);
  });
});
