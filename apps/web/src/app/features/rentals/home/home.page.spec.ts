import { TestBed } from '@angular/core/testing';
import { Session } from '../../../core/session';
import { TeamContext } from '../../../core/team-context';
import { RentalsRepository } from '../../../data/rentals.repository';
import { fakeSession, lhsAdmin } from '../../../testing/fake-session';
import { deal, fakeRentals, summary } from '../../../testing/fake-rentals';
import { HomePage } from './home.page';

/** Brokerage by month for the fake: Apr–Nov ₹4,00,000 each, Dec ₹2,10,000. */
function yearRentals(over: Parameters<typeof summary>[0] = {}) {
  const rentals = fakeRentals([deal(), deal({ id: 'd2', dealType: 'Intake', net: 15000 })]);
  rentals.monthSummary.mockImplementation(async (_t, month) =>
    summary({ month, brokerage: month < '2026-12-01' ? 400000 : month === '2026-12-01' ? 210000 : 0, ...over }));
  return rentals;
}

describe('Rentals Home, team view (old app layout)', () => {
  async function render(rentals = yearRentals(), month = '2026-12-01', admin = true) {
    const me = admin ? lhsAdmin({ twoStepDone: true })
      : lhsAdmin({ memberships: [{ teamId: 'team1', teamName: 'Rentals', name: 'R', role: 'executive', canWrite: false, seesFrom: null }] });
    TestBed.configureTestingModule({
      imports: [HomePage],
      providers: [{ provide: Session, useValue: fakeSession('ready', me) }, { provide: RentalsRepository, useValue: rentals }],
    });
    const ctx = TestBed.inject(TeamContext);
    ctx.setToday('2026-12-10');
    ctx.month.set(month);
    const fixture = TestBed.createComponent(HomePage);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }
  const tile = (el: HTMLElement, label: string) =>
    [...el.querySelectorAll('ks-stat-tile')].map((t) => t.textContent?.replace(/\s+/g, ' ').trim() ?? '').find((t) => t.startsWith(label)) ?? '';
  const cell = (el: HTMLElement, title: string) =>
    [...el.querySelectorAll('ks-till-date-card .cell')].find((c) => c.querySelector('h4')?.textContent?.trim() === title);

  it('loads the whole financial year, Apr to Mar', async () => {
    const rentals = yearRentals();
    await render(rentals);
    expect(rentals.monthSummary).toHaveBeenCalledTimes(12);
    expect(rentals.monthSummary.mock.calls.map((c) => c[1])).toContain('2027-03-01');
  });

  it('till-date card: target by pace, done and pending, red when behind', async () => {
    const el = await render(yearRentals({ brokerage: 50000 }));
    expect(cell(el, 'MTD target (pace)')?.textContent).toContain('₹1.29L'); // 4,20,000 × 8 ÷ 26
    expect(cell(el, 'MTD pending')?.classList).toContain('neg');
  });

  it('till-date card: green when ahead', async () => {
    const el = await render();
    expect(cell(el, 'MTD pending')?.classList).toContain('pos');
    expect(cell(el, 'MTD pending')?.textContent).toContain('+₹80.8k');
  });

  it('shows the old app\'s tiles in its order', async () => {
    const el = await render();
    const labels = [...el.querySelectorAll('ks-stat-tile h4')].map((h) => h.textContent?.trim());
    expect(labels).toEqual(['Dec-26 deal-done brokerage', 'Pod zone', 'MTD pace', 'Still needed this month',
      'YTD vs target (closed months)', 'Required run-rate', 'vs finance budget', 'FY landing at current run-rate']);
  });

  it('YTD tile counts closed months only', async () => {
    const el = await render();
    expect(tile(el, 'YTD vs target')).toContain('₹32L of ₹33.6L through Nov-26');
  });

  it('a past month shows the month variance', async () => {
    const el = await render(yearRentals(), '2026-11-01');
    expect(tile(el, 'Month variance')).toContain('−₹20k');
    expect(tile(el, 'MTD pace')).toBe('');
  });

  it('a sales executive sees no budget, Pod Pay or deal mix', async () => {
    const el = await render(yearRentals({ podPay: null, levels: null }), '2026-12-01', false);
    expect(tile(el, 'vs finance budget')).toBe('');
    expect(el.textContent).not.toContain('Pod Pay');
    expect(el.querySelector('ks-deal-mix')).toBeNull();
  });

  it('month table: twelve months and an FY total, chosen month highlighted', async () => {
    const el = await render();
    const rows = el.querySelectorAll('ks-month-table tbody tr');
    expect(rows.length).toBe(13);
    expect(el.querySelector('ks-month-table tr.hl')?.textContent).toContain('Dec-26');
  });

  it('deal mix: deals by type with net brokerage', async () => {
    const el = await render();
    const text = el.querySelector('ks-deal-mix')?.textContent?.replace(/\s+/g, ' ') ?? '';
    expect(text).toContain('Direct-Portfolio');
    expect(text).toContain('Intake');
    expect(text).toContain('₹45k');
  });
});
