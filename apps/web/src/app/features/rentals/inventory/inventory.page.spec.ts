import { TestBed } from '@angular/core/testing';
import { Me, Session } from '../../../core/session';
import { TeamContext } from '../../../core/team-context';
import { InventoryRepository } from '../../../data/inventory.repository';
import { PlatformRepository } from '../../../data/platform.repository';
import { RentalsRepository } from '../../../data/rentals.repository';
import { activity, fakeInventory, vacancy } from '../../../testing/fake-inventory';
import { fakePlatform } from '../../../testing/fake-platform';
import { fakeRentals } from '../../../testing/fake-rentals';
import { fakeSession, lhsAdmin } from '../../../testing/fake-session';
import { InventoryPage } from './inventory.page';

const withRole = (role: 'executive' | 'coordinator', canWrite = false): Me => {
  const me = lhsAdmin({ userId: 'u9' });
  return { ...me, memberships: [{ ...me.memberships[0], role, canWrite }] };
};

describe('Inventory tab (spec 14)', () => {
  async function render(me: Me, inventory = fakeInventory()) {
    TestBed.configureTestingModule({
      imports: [InventoryPage],
      providers: [
        { provide: Session, useValue: fakeSession('ready', me) },
        { provide: InventoryRepository, useValue: inventory },
        { provide: RentalsRepository, useValue: fakeRentals() },
        { provide: PlatformRepository, useValue: fakePlatform() },
      ],
    });
    TestBed.inject(TeamContext).setToday('2026-12-10');
    const fixture = TestBed.createComponent(InventoryPage);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const tile = (label: string) =>
      [...el.querySelectorAll('ks-stat-tile')]
        .map((t) => [...t.children].map((c) => c.textContent?.trim()).join(' '))
        .find((text) => text.startsWith(label)) ?? '';
    return { el, fixture, inventory, tile };
  }

  const several = () =>
    fakeInventory(
      [
        vacancy(),
        vacancy({
          id: 'v2',
          ivNo: 'IV-2',
          vacantFrom: '2026-12-05',
          noticeFromRenter: null,
          source: 'IV',
          empRosterId: 'r1',
        }),
        vacancy({ id: 'v3', ivNo: 'IV-3', rentedOn: '2026-12-01' }),
      ],
      [activity()],
      ['r2'],
    );

  it('RNT-INV-009 tiles count open vacancies by band and what is due', async () => {
    const { tile } = await render(lhsAdmin(), several());
    expect(tile('Open vacancies')).toContain('2');
    expect(tile('Green 0–15')).toContain('1');
    expect(tile('Yellow 16–30')).toContain('1');
    expect(tile('Escalations due')).toContain('1');
  });

  it('RNT-INV-009 the Open list is most days vacant first; rented ones are listed apart', async () => {
    const { el } = await render(lhsAdmin(), several());
    const [open, rented] = [...el.querySelectorAll('ks-vacancy-list')];
    const ivs = [...open.querySelectorAll('tbody tr')].map((r) =>
      r.children[1].textContent?.trim(),
    );
    expect(ivs).toEqual(['IV-1001', 'IV-2']);
    expect(rented.textContent).toContain('IV-3');
  });

  it('RNT-INV-007 shows the work done: landlord contact today, never posted (stale)', async () => {
    const { el } = await render(lhsAdmin(), several());
    const row = el.querySelector('[data-vacancy="v1"] .work');
    expect(row?.textContent).toContain('Landlord today');
    expect(row?.querySelector('.late')?.textContent).toContain('Posted never');
  });

  it('RNT-INV-009 an executive opens on My, and sees only vacancies they work', async () => {
    const { el } = await render(withRole('executive'), several());
    expect(el.querySelector('.scope .on')?.textContent).toBe('My');
    expect(el.querySelector('[data-vacancy="v1"]')).not.toBeNull();
    expect(el.querySelector('[data-vacancy="v2"]')).toBeNull();
  });

  it('RNT-INV-008 an executive logs work but cannot add, change or delete a vacancy', async () => {
    const { el, fixture } = await render(
      withRole('executive'),
      fakeInventory(undefined, undefined, ['r2']),
    );
    expect(el.querySelector('button.add')).toBeNull();
    el.querySelector<HTMLElement>('[data-vacancy="v1"]')!.click();
    await fixture.whenStable();
    const panel = el.querySelector('ks-vacancy-panel')!;
    expect(panel.textContent).toContain('Log call');
    expect(panel.querySelector('.danger')).toBeNull();
    expect(panel.querySelector('[data-entry="a1"] button')).toBeNull();
  });

  it('RNT-INV-003 the panel shows the clock from the renter notice (AC-9.1)', async () => {
    const { el, fixture } = await render(lhsAdmin());
    el.querySelector<HTMLElement>('[data-vacancy="v1"]')!.click();
    await fixture.whenStable();
    const clock = el.querySelector('ks-vacancy-panel .clock')?.textContent ?? '';
    expect(clock).toContain('Presentable by19 Nov 2026');
    expect(clock).toContain('Escalate by4 Dec 2026');
  });

  it('RNT-INV-008 those who enter data change and delete; delete asks first', async () => {
    const { el, fixture } = await render(lhsAdmin());
    expect(el.querySelector('button.add')).not.toBeNull();
    el.querySelector<HTMLElement>('[data-vacancy="v1"]')!.click();
    await fixture.whenStable();
    expect(el.querySelector('ks-vacancy-panel .danger')?.textContent).toContain('Delete');
    expect(el.querySelector('ks-vacancy-panel [data-entry="a1"] button')).not.toBeNull();
  });
});
