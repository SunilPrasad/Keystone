import { describe, expect, it } from 'vitest';
import {
  addDays,
  band,
  daysVacant,
  DEFAULT_INVENTORY_SETTINGS as SETTINGS,
  inventoryTiles,
  VacancyActivity,
  VacancyDates,
  vacancyClock,
  workDone,
} from './inventory';

const vacancy = (over: Partial<VacancyDates> = {}): VacancyDates => ({
  noticeFromRenter: null,
  vacantFrom: '2026-12-01',
  presentableOn: null,
  rentedOn: null,
  ...over,
});
const HOUR = 3_600_000;
const NOW = { day: '2026-12-10', ms: Date.parse('2026-12-10T12:00:00+05:30') };
const at = (hoursAgo: number, kind: VacancyActivity['kind'] = 'call_landlord') => ({
  kind,
  occurredAt: NOW.ms - hoursAgo * HOUR,
});

describe('inventory (spec 14)', () => {
  it('RNT-INV-002 days vacant and band', () => {
    expect(daysVacant(vacancy(), '2026-12-10')).toBe(9);
    expect(band(vacancy(), '2026-12-10', SETTINGS)).toBe('green');
    const old = vacancy({ vacantFrom: '2026-10-01' });
    expect(daysVacant(old, '2026-12-10')).toBe(70);
    expect(band(old, '2026-12-10', SETTINGS)).toBe('black');
    const rented = vacancy({ vacantFrom: '2026-10-01', rentedOn: '2026-10-20' });
    expect(daysVacant(rented, '2026-12-10')).toBe(19);
    expect(band(rented, '2026-12-10', SETTINGS)).toBeNull();
  });

  it('RNT-INV-002 band edges: 15 Green, 16 Yellow, 45 Red, 46 Black', () => {
    const on = (days: number) =>
      band(vacancy({ vacantFrom: '2026-11-01' }), addDays('2026-11-01', days), SETTINGS);
    expect([on(15), on(16), on(30), on(31), on(45), on(46)]).toEqual([
      'green',
      'yellow',
      'yellow',
      'red',
      'red',
      'black',
    ]);
  });

  it('RNT-INV-002 a vacancy not yet vacant is Green at 0 days', () => {
    const ahead = vacancy({ vacantFrom: '2026-12-20', noticeFromRenter: '2026-11-20' });
    expect(daysVacant(ahead, '2026-12-10')).toBe(0);
    expect(band(ahead, '2026-12-10', SETTINGS)).toBe('green');
  });

  it('RNT-INV-003 MV clock from the renter notice (AC-9.1)', () => {
    const mv = vacancy({ noticeFromRenter: '2026-10-17', vacantFrom: '2026-11-15' });
    const clock = vacancyClock(mv, '2026-12-10', SETTINGS);
    expect(clock.presentableBy).toBe('2026-11-19');
    expect(clock.escalateBy).toBe('2026-12-04');
    expect(clock.isEscalationDue).toBe(true);
    expect(clock.isPresentableLate).toBe(true);
  });

  it('RNT-INV-003 IV clock from the vacant-from date (AC-9.2)', () => {
    const clock = vacancyClock(vacancy({ vacantFrom: '2026-10-01' }), '2026-10-10', SETTINGS);
    expect(clock.presentableBy).toBe('2026-11-03');
    expect(clock.escalateBy).toBe('2026-11-18');
    expect(clock.isEscalationDue).toBe(false);
  });

  it('RNT-INV-003 the release hint shows from Red; a rented vacancy is never late', () => {
    expect(vacancyClock(vacancy(), '2026-12-10', SETTINGS).isReleaseHinted).toBe(false);
    expect(
      vacancyClock(vacancy({ vacantFrom: '2026-11-01' }), '2026-12-10', SETTINGS).isReleaseHinted,
    ).toBe(true);
    const rented = vacancyClock(
      vacancy({ vacantFrom: '2026-09-01', rentedOn: '2026-12-01' }),
      '2026-12-10',
      SETTINGS,
    );
    expect(rented.isEscalationDue || rented.isPresentableLate || rented.isReleaseHinted).toBe(
      false,
    );
  });

  it('RNT-INV-004 Black band: a call 47 h ago is fine, 49 h ago is overdue (AC-9.3)', () => {
    const black = vacancy({ vacantFrom: '2026-10-01' });
    expect(workDone(black, [at(47)], NOW, SETTINGS).isContactOverdue).toBe(false);
    expect(workDone(black, [at(49)], NOW, SETTINGS).isContactOverdue).toBe(true);
    expect(workDone(black, [at(49), at(2, 'email_landlord')], NOW, SETTINGS).isContactOverdue).toBe(
      false,
    );
  });

  it('RNT-INV-004 never contacted is overdue once vacant longer than the gap; rented never', () => {
    expect(
      workDone(vacancy({ vacantFrom: '2026-12-05' }), [], NOW, SETTINGS).isContactOverdue,
    ).toBe(false);
    expect(
      workDone(vacancy({ vacantFrom: '2026-12-01' }), [], NOW, SETTINGS).isContactOverdue,
    ).toBe(true);
    const rented = vacancy({ vacantFrom: '2026-09-01', rentedOn: '2026-12-01' });
    const work = workDone(rented, [], NOW, SETTINGS);
    expect(work.isContactOverdue || work.isPostingStale).toBe(false);
  });

  it('RNT-INV-005 a posting 8 days old is stale (AC-9.4)', () => {
    expect(workDone(vacancy(), [at(8 * 24, 'posting')], NOW, SETTINGS).isPostingStale).toBe(true);
    expect(workDone(vacancy(), [at(6 * 24, 'posting')], NOW, SETTINGS).isPostingStale).toBe(false);
  });

  it('RNT-INV-007 counts postings, visits and offers', () => {
    const work = workDone(
      vacancy(),
      [at(1, 'posting'), at(2, 'visit'), at(3, 'visit'), at(4, 'offer')],
      NOW,
      SETTINGS,
    );
    expect([work.postings, work.visits, work.offers]).toEqual([1, 2, 1]);
  });

  it('RNT-INV-009 tiles count open vacancies only', () => {
    const rows = [
      vacancy(),
      vacancy({ vacantFrom: '2026-10-01' }),
      vacancy({ rentedOn: '2026-12-05' }),
      vacancy({ vacantFrom: '2026-12-20' }),
    ].map((v) => ({
      vacancy: v,
      band: band(v, NOW.day, SETTINGS),
      clock: vacancyClock(v, NOW.day, SETTINGS),
      work: workDone(v, [], NOW, SETTINGS),
    }));
    const tiles = inventoryTiles(rows, NOW.day);
    expect(tiles.open).toBe(3);
    expect(tiles.notYetVacant).toBe(1);
    expect(tiles.byBand).toEqual({ green: 2, yellow: 0, red: 0, black: 1 });
    expect(tiles.escalationsDue).toBe(1);
  });
});
