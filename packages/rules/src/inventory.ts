/**
 * Rentals inventory rules (spec 14): days vacant and band (RNT-INV-002), the rent-or-cancel
 * clock (RNT-INV-003), landlord contact and posting staleness (RNT-INV-004, RNT-INV-005), the
 * work done on a vacancy (RNT-INV-007) and the tab's tiles (RNT-INV-009).
 */
import { IsoDate } from './calendar';

export type Band = 'green' | 'yellow' | 'red' | 'black';
export type ActivityKind =
  'call_landlord' | 'email_landlord' | 'posting' | 'visit' | 'offer' | 'note';

export interface InventorySettings {
  /** Highest days vacant in each band; Black is above Red. */
  bandDays: { green: number; yellow: number; red: number };
  presentableDay: number;
  escalateDay: number;
  /** Longest gap allowed between landlord contacts, in hours, by band. */
  contactGapHours: Record<Band, number>;
  postingStaleDays: number;
  /** The band from which the screen hints that releasing to outside agents is allowed (D-033). */
  releaseHintFrom: Band;
  portals: string[];
}

/** CFG-008: LHS Rentals values. */
export const DEFAULT_INVENTORY_SETTINGS: InventorySettings = {
  bandDays: { green: 15, yellow: 30, red: 45 },
  presentableDay: 33,
  escalateDay: 48,
  contactGapHours: { black: 48, red: 72, yellow: 120, green: 168 },
  postingStaleDays: 7,
  releaseHintFrom: 'red',
  portals: [
    '99acres',
    'MagicBricks',
    'NoBroker',
    'Housing.com',
    'Google',
    'Facebook / Instagram',
    'Other',
  ],
};

const BAND_ORDER: Band[] = ['green', 'yellow', 'red', 'black'];
const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;

export interface VacancyDates {
  noticeFromRenter: IsoDate | null;
  vacantFrom: IsoDate;
  presentableOn: IsoDate | null;
  rentedOn: IsoDate | null;
}

export interface VacancyActivity {
  kind: ActivityKind;
  /** When it happened, in milliseconds. */
  occurredAt: number;
}

function dayNumber(day: IsoDate): number {
  return Math.floor(Date.parse(`${day}T00:00:00Z`) / DAY_MS);
}

export function addDays(day: IsoDate, days: number): IsoDate {
  return new Date((dayNumber(day) + days) * DAY_MS).toISOString().slice(0, 10);
}

/** RNT-INV-002: days from vacant-from to rented (or today), never below 0. */
export function daysVacant(vacancy: VacancyDates, today: IsoDate): number {
  const end = vacancy.rentedOn ?? today;
  return Math.max(0, dayNumber(end) - dayNumber(vacancy.vacantFrom));
}

/** RNT-INV-002: the band of an open vacancy; null when rented. */
export function band(
  vacancy: VacancyDates,
  today: IsoDate,
  settings: InventorySettings,
): Band | null {
  if (vacancy.rentedOn) return null;
  const days = daysVacant(vacancy, today);
  const { green, yellow, red } = settings.bandDays;
  return days <= green ? 'green' : days <= yellow ? 'yellow' : days <= red ? 'red' : 'black';
}

export interface VacancyClock {
  /** Day 0: the renter's notice, else the vacant-from date. */
  dayZero: IsoDate;
  presentableBy: IsoDate;
  escalateBy: IsoDate;
  isPresentableLate: boolean;
  isEscalationDue: boolean;
  /** "Release to agents allowed" is shown (a hint only, D-033). */
  isReleaseHinted: boolean;
}

/** RNT-INV-003: the rent-or-cancel clock. */
export function vacancyClock(
  vacancy: VacancyDates,
  today: IsoDate,
  settings: InventorySettings,
): VacancyClock {
  const dayZero = vacancy.noticeFromRenter ?? vacancy.vacantFrom;
  const presentableBy = addDays(dayZero, settings.presentableDay);
  const escalateBy = addDays(dayZero, settings.escalateDay);
  const isOpen = !vacancy.rentedOn;
  const currentBand = band(vacancy, today, settings);
  return {
    dayZero,
    presentableBy,
    escalateBy,
    isPresentableLate: isOpen && !vacancy.presentableOn && presentableBy < today,
    isEscalationDue: isOpen && escalateBy <= today,
    isReleaseHinted:
      currentBand !== null &&
      BAND_ORDER.indexOf(currentBand) >= BAND_ORDER.indexOf(settings.releaseHintFrom),
  };
}

export interface WorkDone {
  /** Milliseconds of the last landlord call or email; null when never. */
  lastContact: number | null;
  isContactOverdue: boolean;
  /** The gap that applies, in hours; null when rented. */
  contactGapHours: number | null;
  lastPosting: number | null;
  isPostingStale: boolean;
  postings: number;
  visits: number;
  offers: number;
}

/** RNT-INV-004, RNT-INV-005, RNT-INV-007: what the team has done for one vacancy. */
export function workDone(
  vacancy: VacancyDates,
  activities: readonly VacancyActivity[],
  now: { day: IsoDate; ms: number },
  settings: InventorySettings,
): WorkDone {
  const latest = (kinds: ActivityKind[]) => {
    const times = activities.filter((a) => kinds.includes(a.kind)).map((a) => a.occurredAt);
    return times.length ? Math.max(...times) : null;
  };
  const count = (kind: ActivityKind) => activities.filter((a) => a.kind === kind).length;
  const lastContact = latest(['call_landlord', 'email_landlord']);
  const lastPosting = latest(['posting']);
  const currentBand = band(vacancy, now.day, settings);
  const vacantHours = daysVacant(vacancy, now.day) * 24;

  let isContactOverdue = false;
  let isPostingStale = false;
  const contactGapHours = currentBand ? settings.contactGapHours[currentBand] : null;
  if (contactGapHours !== null) {
    isContactOverdue =
      lastContact === null
        ? vacantHours > contactGapHours
        : now.ms - lastContact > contactGapHours * HOUR_MS;
    const staleHours = settings.postingStaleDays * 24;
    isPostingStale =
      lastPosting === null ? vacantHours > staleHours : now.ms - lastPosting > staleHours * HOUR_MS;
  }
  return {
    lastContact,
    isContactOverdue,
    contactGapHours,
    lastPosting,
    isPostingStale,
    postings: count('posting'),
    visits: count('visit'),
    offers: count('offer'),
  };
}

export interface InventoryTiles {
  open: number;
  /** Open vacancies whose vacant-from date is still ahead. */
  notYetVacant: number;
  byBand: Record<Band, number>;
  escalationsDue: number;
  contactOverdue: number;
  postingStale: number;
}

/** RNT-INV-009: the tiles, counted over open vacancies. */
export function inventoryTiles(
  rows: readonly {
    vacancy: VacancyDates;
    clock: VacancyClock;
    work: WorkDone;
    band: Band | null;
  }[],
  today: IsoDate,
): InventoryTiles {
  const open = rows.filter((row) => !row.vacancy.rentedOn);
  const byBand: Record<Band, number> = { green: 0, yellow: 0, red: 0, black: 0 };
  for (const row of open) if (row.band) byBand[row.band] += 1;
  return {
    open: open.length,
    notYetVacant: open.filter((row) => row.vacancy.vacantFrom > today).length,
    byBand,
    escalationsDue: open.filter((row) => row.clock.isEscalationDue).length,
    contactOverdue: open.filter((row) => row.work.isContactOverdue).length,
    postingStale: open.filter((row) => row.work.isPostingStale).length,
  };
}
