import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { vi } from 'vitest';
import { RentalsRepository } from '../../../data/rentals.repository';
import { type } from '../../../testing/fake-session';
import { deal, fakeRentals, ROSTER, TYPES } from '../../../testing/fake-rentals';
import { DealDialog, DealDialogData } from './deal.dialog';

describe('Add / change deal (RNT-DEAL-001 to RNT-DEAL-004)', () => {
  async function render(data: Partial<DealDialogData> = {}) {
    const rentals = fakeRentals();
    const close = vi.fn();
    TestBed.configureTestingModule({
      imports: [DealDialog],
      providers: [
        { provide: RentalsRepository, useValue: rentals },
        { provide: MatDialogRef, useValue: { close } },
        {
          provide: MAT_DIALOG_DATA,
          useValue: {
            teamId: 'team1',
            deal: null,
            types: TYPES,
            roster: ROSTER,
            today: '2026-12-10',
            ...data,
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(DealDialog);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const input = (name: string) => el.querySelector(`input[name="${name}"]`) as HTMLInputElement;
    const submit = async () => {
      el.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
      await fixture.whenStable();
    };
    return { el, rentals, close, input, submit, fixture };
  }

  it('RNT-DEAL-001 says what is missing instead of saving', async () => {
    const { el, rentals, submit } = await render();
    await submit();
    expect(el.querySelector('.error')?.textContent).toContain('Type the property');
    expect(rentals.saveDeal).not.toHaveBeenCalled();
  });

  it('RNT-DEAL-002 shows net as gross × share while typing', async () => {
    const { el, input, fixture } = await render({ deal: deal({ dealType: 'Intake', gross: 0 }) });
    type(input('gross'), '40k');
    await fixture.whenStable();
    expect(el.textContent).toContain('Net ₹20,000');
  });

  it('RNT-DEAL-005 refuses a move-in before the deal date', async () => {
    const { el, rentals, submit } = await render({
      deal: deal({ dealDate: '2026-12-08', moveIn: '2026-12-05' }),
    });
    await submit();
    expect(el.querySelector('.error')?.textContent).toContain('move-in date cannot be before');
    expect(rentals.saveDeal).not.toHaveBeenCalled();
  });

  it('RNT-DEAL-001 saves a complete deal and closes', async () => {
    const { rentals, close, submit } = await render({ deal: deal() });
    await submit();
    expect(rentals.saveDeal).toHaveBeenCalledWith(
      'team1',
      'd1',
      expect.objectContaining({ gross: 30000, share: 1, status: 'open' }),
    );
    expect(close).toHaveBeenCalledWith(true);
  });

  it('RNT-DEAL-004 a collected date makes the deal collected', async () => {
    const { rentals, submit } = await render({ deal: deal({ collectedOn: '2026-12-06' }) });
    await submit();
    expect(rentals.saveDeal).toHaveBeenCalledWith(
      'team1',
      'd1',
      expect.objectContaining({ status: 'collected', collectedOn: '2026-12-06' }),
    );
  });

  it('RNT-DEAL-003 offers as closers only people on the roster on the deal date', async () => {
    const { fixture } = await render({ deal: deal() });
    const names = (fixture.componentInstance as unknown as { closers: () => { name: string }[] })
      .closers()
      .map((r) => r.name);
    expect(names).toEqual(['Asha Kulkarni', 'Ravi Deshmukh']);
  });

  // RNT-DEAL-003: the coordinator box only with two or more coordinators in the deal's month
  const meera = {
    ...ROSTER[0],
    id: 'c1',
    name: 'Meera Joshi',
    seat: 'coordinator' as const,
    inPodPay: false,
    pay: [],
  };
  const nikhil = { ...meera, id: 'c2', name: 'Nikhil More', joinedOn: '2026-11-16' };

  it('RNT-DEAL-003 one active coordinator: no coordinator box, and none is saved', async () => {
    const { el, rentals, submit } = await render({
      deal: deal({ dealDate: '2026-10-20', moveIn: '2026-10-25', coordinatorId: 'c1' }),
      roster: [...ROSTER, meera, nikhil],
    });
    expect(el.querySelector('mat-select[name="coordinator"]')).toBeNull();
    await submit();
    expect(rentals.saveDeal).toHaveBeenCalledWith(
      'team1',
      'd1',
      expect.objectContaining({ coordinatorId: null }),
    );
  });

  it('RNT-DEAL-003 two coordinators in the month: the box appears', async () => {
    const { el } = await render({ deal: deal(), roster: [...ROSTER, meera, nikhil] });
    expect(el.querySelector('mat-select[name="coordinator"]')).not.toBeNull();
  });
});
