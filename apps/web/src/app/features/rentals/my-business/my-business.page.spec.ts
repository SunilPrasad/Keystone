import { TestBed } from '@angular/core/testing';
import { Session } from '../../../core/session';
import { TeamContext } from '../../../core/team-context';
import { IncentiveRepository } from '../../../data/incentive.repository';
import { RentalsRepository } from '../../../data/rentals.repository';
import { fakeIncentive, incentiveMonth, incentivePerson } from '../../../testing/fake-incentive';
import { deal, fakeRentals } from '../../../testing/fake-rentals';
import { fakeSession, lhsAdmin } from '../../../testing/fake-session';
import { MyBusinessPage } from './my-business.page';

/** Ravi, a Sales Executive on ₹25,000 fixed (Target ₹1.75L), joined in November and closed one
 *  ₹30,000 deal there, already collected. */
const ravi = (month: string) =>
  incentivePerson({
    mine: true,
    value: month === '2026-11-01' ? 30000 : 0,
    deals: month === '2026-11-01' ? 1 : 0,
  });
const novemberDeal = deal({ closerId: 'se1', collectedOn: '2026-11-20', dealDate: '2026-11-05' });

async function render() {
  const incentives = fakeIncentive((m) =>
    incentiveMonth({ month: m, people: m >= '2026-11-01' ? [ravi(m)] : [] }),
  );
  const rentals = {
    ...fakeRentals(),
    deals: vi.fn(async (_team: string, m: string) => ({
      month: m === '2026-11-01' ? [novemberDeal] : [],
      carried: [],
    })),
  };
  const executive = lhsAdmin({
    memberships: [
      {
        teamId: 'team1',
        teamName: 'Rentals',
        name: 'Ravi',
        role: 'executive',
        canWrite: false,
        seesFrom: null,
      },
    ],
  });
  TestBed.configureTestingModule({
    imports: [MyBusinessPage],
    providers: [
      { provide: Session, useValue: fakeSession('ready', executive) },
      { provide: IncentiveRepository, useValue: incentives },
      { provide: RentalsRepository, useValue: rentals },
    ],
  });
  TestBed.inject(TeamContext).setToday('2026-12-10');
  const fixture = TestBed.createComponent(MyBusinessPage);
  await fixture.whenStable();
  return { el: fixture.nativeElement as HTMLElement, rentals };
}
const text = (node: Element | null) => node?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
/** A table row as its cells, joined by single spaces. */
const cells = (row: Element | null) =>
  [...(row?.querySelectorAll('td, th') ?? [])].map(text).join(' ');

describe("an executive's Business tab (RNT-HOME-007)", () => {
  it('RNT-HOME-007 their own months from joining, with collected and the year so far', async () => {
    const { el } = await render();
    const rows = [...el.querySelectorAll('[data-closer-table] tbody tr')].map(cells);
    expect(rows).toHaveLength(5); // Nov to Mar
    expect(rows[0]).toBe('Nov-26 ₹25k ₹1.75L ₹30k ₹30k −₹1.45L 17% 1');
    expect(rows[2]).toBe('Jan-27 ₹25k ₹1.75L — — — — —');
    expect(cells(el.querySelector('[data-closer-table] tfoot tr'))).toBe(
      'Year so far  ₹3.5L ₹30k ₹30k −₹3.2L 9% 1', // the Fixed column has no total,
    );
    expect(el.querySelector('[data-closer-chart]')).not.toBeNull();
  });

  it('RNT-HOME-004 needed per month: (year target − booked) ÷ months left', async () => {
    const { el } = await render();
    expect(text(el.querySelector('[data-needed]'))).toBe(
      'Year target ₹8.75L · booked so far ₹30k · needs ₹2.82L a month for the 3 months left',
    );
  });

  it('RNT-FUN-011 deals are read only for months that have started', async () => {
    const { rentals } = await render();
    const months = rentals.deals.mock.calls.map((call) => call[1]);
    expect(months).toContain('2026-12-01');
    expect(months).not.toContain('2027-01-01');
  });
});
