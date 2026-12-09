const TZ = "America/Toronto";
const DAY = 86_400_000;

/** All dates render in Toronto time on both server and client, so hydration always matches. */
export function longDate(iso: string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, weekday: "long", month: "long", day: "numeric" }).format(
    new Date(iso),
  );
}

export function clock(iso: string) {
  return new Intl.DateTimeFormat("en-US", { timeZone: TZ, hour: "numeric", minute: "2-digit" }).format(new Date(iso));
}

function dayKey(iso: string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(
    new Date(iso),
  );
}

/** "today at 7:02 AM", "yesterday at 7:01 AM", or "Dec 3 at 7:00 AM" */
export function whenChecked(iso: string, nowIso: string) {
  const d = dayKey(iso);
  if (d === dayKey(nowIso)) return `today at ${clock(iso)}`;
  if (d === dayKey(new Date(Date.parse(nowIso) - DAY).toISOString())) return `yesterday at ${clock(iso)}`;
  const md = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, month: "short", day: "numeric" }).format(new Date(iso));
  return `${md} at ${clock(iso)}`;
}

/** Short relative age: "today", "1 day ago", "12 days ago", "Nov 3". */
export function age(iso: string, nowIso: string) {
  const days = Math.floor((Date.parse(nowIso) - Date.parse(iso)) / DAY);
  if (days <= 0) return "today";
  if (days === 1) return "1 day ago";
  if (days < 30) return `${days} days ago`;
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, month: "short", day: "numeric" }).format(new Date(iso));
}

export function joinNames(names: string[]) {
  if (names.length <= 1) return names.join("");
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}
