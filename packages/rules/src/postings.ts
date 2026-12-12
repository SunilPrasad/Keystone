/**
 * Rentals postings balance (RNT-FUN-009, D-040, D-021): one balance for the whole team.
 * opening + added − used = closing; each month opens on the previous closing. Pure.
 */

/** One month as the database gives it. Only the first month carries an opening. */
export interface PostingsMonthInput {
  month: string;
  opening: number | null;
  added: number;
  /** The team's postings for the month; null = not entered (counted as 0). */
  used: number | null;
}

export interface PostingsMonth {
  month: string;
  opening: number;
  added: number;
  used: number;
  usedEntered: boolean;
  closing: number;
}

export interface PostingsRunway {
  /** Months the closing lasts at the pace; null when there is no pace to go by. */
  months: number | null;
  /** The pace used: the month's planned postings, else the last 3 months' average use. */
  pace: number;
  basis: 'plan' | 'average' | null;
  /** Under 1 month (D-021). */
  low: boolean;
}

/** Each month's balance from the first one listed. Empty when the first carries no opening. */
export function postingsBalance(months: readonly PostingsMonthInput[]): PostingsMonth[] {
  const out: PostingsMonth[] = [];
  if (!months.length || months[0].opening == null) return out;
  let open = months[0].opening;
  for (const m of months) {
    const used = m.used ?? 0;
    const added = m.added ?? 0;
    const closing = open + added - used;
    out.push({ month: m.month, opening: open, added, used, usedEntered: m.used != null, closing });
    open = closing;
  }
  return out;
}

/**
 * How long the last month's closing lasts (D-021): at the month's planned postings when there
 * is a plan, otherwise at the average use of the last 3 months. Rounded to 0.1 month.
 */
export function postingsRunway(
  balance: readonly PostingsMonth[],
  plannedPerMonth: number | null,
): PostingsRunway {
  const last = balance[balance.length - 1];
  if (!last) return { months: null, pace: 0, basis: null, low: false };
  const recent = balance.slice(-3);
  const average = recent.reduce((t, m) => t + m.used, 0) / recent.length;
  const basis =
    plannedPerMonth != null && plannedPerMonth > 0 ? 'plan' : average > 0 ? 'average' : null;
  const pace = basis === 'plan' ? plannedPerMonth! : basis === 'average' ? average : 0;
  const months = pace > 0 ? Math.round((Math.max(0, last.closing) / pace) * 10) / 10 : null;
  return { months, pace: Math.round(pace * 10) / 10, basis, low: months !== null && months < 1 };
}
