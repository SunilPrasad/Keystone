import { TestBed } from '@angular/core/testing';
import { Session } from '../../../core/session';
import { TeamContext } from '../../../core/team-context';
import { RentalsRepository } from '../../../data/rentals.repository';
import { fakeSession, lhsAdmin } from '../../../testing/fake-session';
import { fakeRentals, summary } from '../../../testing/fake-rentals';
import { HomePage } from './home.page';

describe('Rentals Home (RNT-TGT-001 to RNT-TGT-007)', () => {
  async function render(rentals = fakeRentals(), month = '2026-12-01') {
    TestBed.configureTestingModule({
      imports: [HomePage],
      providers: [{ provide: Session, useValue: fakeSession('ready', lhsAdmin({ twoStepDone: true })) },
                  { provide: RentalsRepository, useValue: rentals }],
    });
    const ctx = TestBed.inject(TeamContext);
    ctx.setToday('2026-12-10');
    ctx.month.set(month);
    const fixture = TestBed.createComponent(HomePage);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }
  const tile = (el: HTMLElement, label: string) =>
    [...el.querySelectorAll('.tile')].map((t) => t.textContent?.replace(/\s+/g, ' ').trim() ?? '').find((t) => t.startsWith(label)) ?? '';

  it('shows brokerage against the target and where the target comes from', async () => {
    const el = await render();
    expect(el.querySelector('.lead')?.textContent).toContain('₹4,20,000');
    expect(el.querySelector('.lead')?.textContent).toContain('(pod Target 7×)');
    expect(tile(el, 'Deal-done brokerage')).toContain('₹2,10,000');
    expect(tile(el, 'Deal-done brokerage')).toContain('50% of target');
  });

  it('shows the zone', async () => {
    const el = await render();
    expect(tile(el, 'Pod zone')).toContain('Poor');
  });

  it('in the running month: against pace and still needed, with deals at ₹20k (RNT-TGT-006, RNT-TGT-007)', async () => {
    const el = await render();
    // Dec 2026, Tuesday off: 26 working days, 8 by the 10th → pace ₹1,29,231; ₹2,10,000 is ahead.
    expect(tile(el, 'Against pace')).toContain('+₹80,769');
    expect(tile(el, 'Still needed this month')).toContain('₹2,10,000');
    expect(tile(el, 'Still needed this month')).toContain('≈ 11 deals');
  });

  it('a past month shows the month variance instead of pace', async () => {
    const rentals = fakeRentals();
    rentals.monthSummary.mockImplementation(async (_t, month) => summary({ month, brokerage: 450000 }));
    const el = await render(rentals, '2026-11-01');
    expect(tile(el, 'Month variance')).toContain('+₹30,000');
    expect(tile(el, 'Against pace')).toBe('');
  });

  it('hides Pod Pay and levels from someone who may not see salary totals', async () => {
    const rentals = fakeRentals();
    rentals.monthSummary.mockImplementation(async (_t, month) => summary({ month, podPay: null, levels: null }));
    const el = await render(rentals);
    expect(el.textContent).not.toContain('Pod Pay');
    expect(el.textContent).not.toContain('Threshold');
  });
});
