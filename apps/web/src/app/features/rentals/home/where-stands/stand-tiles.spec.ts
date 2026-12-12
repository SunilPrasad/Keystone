import { closerStanding, CloserStandInput } from '@keystone/rules';
import { standTiles, signed } from './stand-tiles';

const base: CloserStandInput = {
  counts: null,
  plan: { visited: 36, offers: 36, deals: 27 },
  depthGate: 5,
  minimums: { activeOffers: 2, hotProspects: 10 },
  deals: 0,
  fraction: 10 / 26,
};
const tiles = (over: Partial<CloserStandInput>, isRunning = true, podDeals: number | null = null) =>
  standTiles(closerStanding({ ...base, ...over }), isRunning, podDeals);
const tile = (list: ReturnType<typeof standTiles>, key: string) => list.find((t) => t.key === key)!;

describe('the words of the Where X stands tiles (RNT-HOME-001)', () => {
  it('RNT-HOME-001 nothing typed yet: the old screenshot', () => {
    const list = tiles({}, true, 0);
    expect(tile(list, 'visited')).toMatchObject({
      big: '—',
      tag: 'VS PACE',
      lines: ['Enter your day-end counts to see where you stand', 'month target 36'],
    });
    expect(tile(list, 'depth').lines[0]).toBe('Enter visits and show & tells to see this');
    expect(tile(list, 'deals')).toMatchObject({
      big: '−10',
      state: 'bad',
      lines: ['0 closed vs 10 expected by today', 'month target 27', 'the pod closed 0'],
    });
  });

  it('RNT-HOME-001 depth and the day-end counts', () => {
    const list = tiles({
      plan: { visited: 15, offers: 14, deals: 11 },
      counts: { visited: 10, snt: 42, offers: 5, activeOffers: 1, hotProspects: 12 },
    });
    expect(tile(list, 'depth')).toMatchObject({
      big: '4.2×',
      state: 'warn',
      lines: ['42 show & tells ÷ 10 visited renters', 'target 5×'],
    });
    expect(tile(list, 'active')).toMatchObject({
      big: '1',
      tag: 'NOW',
      lines: ['offers live today · your day-end count', 'target 2+'],
    });
  });

  it('RNT-HOME-001 a past month compares with the month target', () => {
    const list = tiles(
      { plan: { visited: 15, offers: 14, deals: 11 }, fraction: 1, deals: 12 },
      false,
    );
    expect(tile(list, 'deals')).toMatchObject({
      big: '+1',
      tag: 'VS TARGET',
      lines: ['12 closed vs 11 target', 'month target 11'],
    });
  });

  it('RNT-HOME-001 no target, and before deal logging', () => {
    const noTarget = tiles({ plan: { visited: 0, offers: 0, deals: 0 }, deals: 2 });
    expect(tile(noTarget, 'visited')).toMatchObject({ big: '—', lines: ['target not set'] });
    expect(tile(noTarget, 'deals')).toMatchObject({
      big: '2',
      lines: ['2 closed', 'target not set'],
    });
    expect(tile(tiles({ deals: null }), 'deals').lines[0]).toBe('before deal logging started');
  });

  it('RNT-HOME-001 a gap reads +3, −10 or 0', () => {
    expect([signed(3), signed(-10), signed(0)]).toEqual(['+3', '−10', '0']);
  });
});
