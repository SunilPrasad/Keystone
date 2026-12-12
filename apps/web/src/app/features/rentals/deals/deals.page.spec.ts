import { TestBed } from '@angular/core/testing';
import { Me, Session } from '../../../core/session';
import { TeamContext } from '../../../core/team-context';
import { RentalsRepository } from '../../../data/rentals.repository';
import { fakeSession, lhsAdmin } from '../../../testing/fake-session';
import { deal, fakeRentals } from '../../../testing/fake-rentals';
import { DealsPage } from './deals.page';

describe('Deals tab (RNT-DEAL-006, RNT-DEAL-008)', () => {
  async function render(me: Me, rentals = fakeRentals()) {
    TestBed.configureTestingModule({
      imports: [DealsPage],
      providers: [
        { provide: Session, useValue: fakeSession('ready', me) },
        { provide: RentalsRepository, useValue: rentals },
      ],
    });
    const ctx = TestBed.inject(TeamContext);
    ctx.setToday('2026-12-10');
    ctx.month.set('2026-12-01');
    const fixture = TestBed.createComponent(DealsPage);
    await fixture.whenStable();
    return { el: fixture.nativeElement as HTMLElement, rentals, fixture };
  }

  it("RNT-DEAL-008 lists the month's deals with the closer's name, in rupees", async () => {
    const { el } = await render(lhsAdmin({ twoStepDone: true }));
    const row = el.querySelector('tbody tr')?.textContent ?? '';
    expect(row).toContain('2BHK Wakad – Flat 101');
    expect(row).toContain('Ravi Deshmukh');
    expect(row).toContain('₹30,000');
  });

  it('RNT-DEAL-008 adds up net, collected and still to collect', async () => {
    const rentals = fakeRentals([
      deal(),
      deal({ id: 'd2', net: 20000, status: 'collected', collectedOn: '2026-12-05' }),
    ]);
    const { el } = await render(lhsAdmin({ twoStepDone: true }), rentals);
    const tiles = [...el.querySelectorAll('ks-stat-tile')].map((t) =>
      [...t.children].map((c) => c.textContent?.trim()).join(' '),
    );
    expect(tiles).toContain('Net brokerage ₹50,000');
    expect(tiles).toContain('Collected ₹20,000');
    expect(tiles).toContain('Still to collect ₹30,000');
  });

  it('RNT-DEAL-005 marks an Open deal as Delayed when move-in is near and paperwork is not done', async () => {
    const rentals = fakeRentals([deal({ moveIn: '2026-12-12', paperworkDone: null })]);
    const { el } = await render(lhsAdmin({ twoStepDone: true }), rentals);
    expect(el.querySelector('.pill.late')?.textContent).toContain('Delayed');
  });

  it('RNT-DEAL-006 shows Open deals carried from earlier months', async () => {
    const rentals = fakeRentals(
      [],
      [deal({ id: 'old', property: 'Old flat', dealDate: '2026-11-20' })],
    );
    const { el } = await render(lhsAdmin({ twoStepDone: true }), rentals);
    expect(el.textContent).toContain('Open deals from earlier months (1)');
    expect(el.textContent).toContain('Old flat');
  });

  it('RNT-DEAL-007 offers Add, Change and Delete to those who may enter data', async () => {
    const { el } = await render(lhsAdmin({ twoStepDone: true }));
    expect(el.querySelector('button.add')).not.toBeNull();
    expect(el.textContent).toContain('Change');
  });

  it('RNT-DEAL-007 offers no changes to a coordinator without "can enter data"', async () => {
    const { el } = await render(
      lhsAdmin({
        memberships: [
          {
            teamId: 'team1',
            teamName: 'Rentals',
            name: 'C',
            role: 'coordinator',
            canWrite: false,
            seesFrom: null,
          },
        ],
      }),
    );
    expect(el.querySelector('button.add')).toBeNull();
    expect(el.textContent).not.toContain('Change');
  });
});
