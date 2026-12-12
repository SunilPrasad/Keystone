/**
 * The rows the Inventory tab shows (RNT-INV-007, RNT-INV-009), put together from the loaded
 * records. The clock, band and work done come from @keystone/rules; this file only joins them
 * with names and orders the lists.
 */
import {
  ActivityKind,
  Band,
  band,
  daysVacant,
  InventorySettings,
  VacancyClock,
  vacancyClock,
  WorkDone,
  workDone,
} from '@keystone/rules';
import { Activity, Vacancy } from '../../../data/inventory.repository';
import { RosterRow } from '../../../data/rentals.repository';

export interface VacancyView {
  vacancy: Vacancy;
  daysVacant: number;
  band: Band | null;
  clock: VacancyClock;
  work: WorkDone;
  empName: string;
  isMine: boolean;
  /** The vacancy's log, newest first. */
  entries: Activity[];
}

export const BAND_LABEL: Record<Band, string> = {
  green: 'Green',
  yellow: 'Yellow',
  red: 'Red',
  black: 'Black',
};

export const ACTIVITY_LABEL: Record<ActivityKind, string> = {
  call_landlord: 'Call to landlord',
  email_landlord: 'Email to landlord',
  posting: 'Posting',
  visit: 'Visit',
  offer: 'Offer',
  note: 'Note',
};

export function vacancyViews(
  vacancies: readonly Vacancy[],
  activities: readonly Activity[],
  roster: readonly RosterRow[],
  myRosterIds: ReadonlySet<string>,
  now: { day: string; ms: number },
  settings: InventorySettings,
): VacancyView[] {
  const names = new Map(roster.map((row) => [row.id, row.name]));
  const byVacancy = new Map<string, Activity[]>();
  for (const entry of activities) {
    byVacancy.set(entry.vacancyId, [...(byVacancy.get(entry.vacancyId) ?? []), entry]);
  }
  return vacancies.map((vacancy) => {
    const entries = byVacancy.get(vacancy.id) ?? [];
    const timed = entries.map((e) => ({ kind: e.kind, occurredAt: Date.parse(e.occurredAt) }));
    return {
      vacancy,
      daysVacant: daysVacant(vacancy, now.day),
      band: band(vacancy, now.day, settings),
      clock: vacancyClock(vacancy, now.day, settings),
      work: workDone(vacancy, timed, now, settings),
      empName: vacancy.empRosterId ? (names.get(vacancy.empRosterId) ?? '') : '',
      isMine: !!vacancy.empRosterId && myRosterIds.has(vacancy.empRosterId),
      entries,
    };
  });
}

/** Open vacancies, most days vacant first (RNT-INV-009). */
export function openList(views: readonly VacancyView[]): VacancyView[] {
  return views.filter((v) => !v.vacancy.rentedOn).sort((a, b) => b.daysVacant - a.daysVacant);
}

/** Rented vacancies, newest first. */
export function rentedList(views: readonly VacancyView[]): VacancyView[] {
  return views
    .filter((v) => !!v.vacancy.rentedOn)
    .sort((a, b) => (b.vacancy.rentedOn ?? '').localeCompare(a.vacancy.rentedOn ?? ''));
}

/** "today" under 24 hours, else "3d"; "never" when there is none (RNT-INV-007). */
export function sinceText(time: number | null, nowMs: number): string {
  if (time === null) return 'never';
  const hours = (nowMs - time) / 3_600_000;
  return hours < 24 ? 'today' : `${Math.floor(hours / 24)}d`;
}
