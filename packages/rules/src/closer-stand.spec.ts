import { describe, expect, it } from 'vitest';
import { closerTiles, expectedBy, signed } from './closer-stand';

const base = {
  plan: { visited: 15, offers: 14, deals: 11 },
  depthGate: 5,
  minimums: { activeOffers: 2, hotProspects: 10 },
  deals: 0,
  fraction: 10 / 26,
  running: true,
};
const tile = (t: ReturnType<typeof closerTiles>, key: string) => t.find((x) => x.key === key)!;

describe('Where X stands (SRS §3.4)', () => {
  it('AC-7.2: visits target 15, 20 done against 14 expected shows +6; 7 offers against 14 shows −7', () => {
    const t = closerTiles({
      ...base,
      fraction: 14 / 15,
      plan: { visited: 15, offers: 15, deals: 11 },
      counts: { visited: 20, snt: 100, offers: 7, active_offers: 2, hot_prospects: 10 },
    });
    expect(tile(t, 'visited')).toMatchObject({ big: '+6', state: 'ok' });
    expect(tile(t, 'offers')).toMatchObject({ big: '−7', state: 'bad' });
  });
  it('nothing typed yet: the old screenshot', () => {
    const t = closerTiles({
      ...base,
      plan: { visited: 36, offers: 36, deals: 27 },
      counts: null,
      podDeals: 0,
    });
    expect(tile(t, 'visited')).toMatchObject({
      big: '—',
      lines: ['Enter your day-end counts to see where you stand', 'month target 36'],
    });
    expect(tile(t, 'depth').lines[0]).toBe('Enter visits and show & tells to see this');
    expect(tile(t, 'deals')).toMatchObject({
      big: '−10',
      state: 'bad',
      lines: ['0 closed vs 10 expected by today', 'month target 27', 'the pod closed 0'],
    });
  });
  it('depth below the gate is amber, never red', () => {
    const t = closerTiles({
      ...base,
      counts: { visited: 10, snt: 42, offers: 5, active_offers: 1, hot_prospects: 12 },
    });
    expect(tile(t, 'depth')).toMatchObject({
      big: '4.2×',
      state: 'warn',
      lines: ['42 show & tells ÷ 10 visited renters', 'target 5×'],
    });
    expect(tile(t, 'active')).toMatchObject({ big: '1', state: 'warn', tag: 'NOW' });
    expect(tile(t, 'hot')).toMatchObject({ big: '12', state: 'ok' });
  });
  it('a past month compares with the month target', () => {
    const t = closerTiles({
      ...base,
      running: false,
      fraction: 1,
      deals: 12,
      counts: { visited: 15, snt: 80, offers: 14, active_offers: 2, hot_prospects: 10 },
    });
    expect(tile(t, 'deals')).toMatchObject({
      big: '+1',
      tag: 'VS TARGET',
      lines: ['12 closed vs 11 target', 'month target 11'],
    });
  });
  it('no target (not in Pod Pay): grey tiles', () => {
    const t = closerTiles({
      ...base,
      plan: { visited: 0, offers: 0, deals: 0 },
      deals: 2,
      counts: null,
    });
    expect(tile(t, 'visited').state).toBe('na');
    expect(tile(t, 'deals')).toMatchObject({ big: '2', state: 'na' });
  });
  it('before deal logging', () => {
    expect(tile(closerTiles({ ...base, deals: null, counts: null }), 'deals').lines[0]).toBe(
      'before deal logging started',
    );
  });
  it('helpers', () => {
    expect([signed(3), signed(-10), signed(0)]).toEqual(['+3', '−10', '0']);
    expect(expectedBy(27, 10 / 26)).toBe(10);
  });
});
