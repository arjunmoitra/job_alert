/** Postings asking for more years than this (using the average of a range) are hidden. */
export const MAX_YEARS = 3;

/** The inbox only shows postings published within this many days. */
export const MAX_AGE_DAYS = 3;

const DAY = 86_400_000;

/** True when a date is within the inbox window (or unknown). */
export function isRecent(iso: string | undefined, nowMs: number): boolean {
  if (!iso) return true;
  return nowMs - Date.parse(iso) <= MAX_AGE_DAYS * DAY;
}
