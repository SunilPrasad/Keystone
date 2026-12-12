/**
 * Turning database rows into the app's types, and database errors into words a person can act
 * on. Every repository uses these, so screens always get clean values (CLAUDE.md, ARC-002).
 */

/** A row or JSON object as the database returns it: snake_case keys, loosely typed values. */
export type Raw = Record<string, any>;

/** A number, or null when the database has none. Numeric columns can arrive as strings. */
export function toNumber(value: unknown): number | null {
  return value === null || value === undefined ? null : Number(value);
}

/** A number, or the fallback when the database has none. */
export function toNumberOr(value: unknown, fallback: number): number {
  return value === null || value === undefined ? fallback : Number(value);
}

/** A date or timestamp as `YYYY-MM-DD`; null stays null. */
export function toDay(value: unknown): string | null {
  return value === null || value === undefined ? null : String(value).slice(0, 10);
}

/** A date that is always present, as `YYYY-MM-DD`. */
export function toRequiredDay(value: unknown): string {
  return String(value).slice(0, 10);
}

/** Database checks whose names mean something to a person, and what to tell them. */
const CHECK_MESSAGES: [RegExp, string][] = [
  [/row-level security|permission denied/, 'You may not save this.'],
  [/invalid input syntax for type integer/, 'Whole numbers only (0, 1, 2 …).'],
  [/move_in_not_before_deal/, 'The move-in date cannot be before the deal date.'],
  [/status_matches_collected/, 'Status and collected date do not agree.'],
  [/_check"/, 'A number is not allowed here: use whole numbers, 0 or more.'],
];

/**
 * The message to show after a refused save. Messages the database writes for people (a locked
 * month, a balance already started) pass through unchanged.
 */
export function friendlyError(message: string): string {
  return CHECK_MESSAGES.find(([pattern]) => pattern.test(message))?.[1] ?? message;
}

/** The message of anything thrown while loading. */
export function errorText(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (error && typeof error === 'object' && 'message' in error) return String(error.message);
  return String(error);
}
