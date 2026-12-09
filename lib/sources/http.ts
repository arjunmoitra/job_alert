const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";

export class FetchError extends Error {
  constructor(
    message: string,
    public status?: number,
  ) {
    super(message);
  }
}

/** One polite request: a normal browser user agent, a timeout, and a clear error on non-2xx. */
export async function request(url: string, init: RequestInit & { timeoutMs?: number } = {}) {
  const { timeoutMs = 20_000, headers, ...rest } = init;
  const res = await fetch(url, {
    ...rest,
    headers: { "User-Agent": UA, "Accept-Language": "en-CA,en;q=0.9", ...(headers || {}) },
    redirect: "follow",
    signal: AbortSignal.timeout(timeoutMs),
    cache: "no-store",
  });
  if (!res.ok) {
    throw new FetchError(`${new URL(url).host} answered HTTP ${res.status}`, res.status);
  }
  return res;
}

export async function getJson<T = unknown>(url: string, init: RequestInit & { timeoutMs?: number } = {}) {
  const res = await request(url, { ...init, headers: { Accept: "application/json", ...(init.headers || {}) } });
  return (await res.json()) as T;
}

export async function postJson<T = unknown>(url: string, body: unknown, init: RequestInit & { timeoutMs?: number } = {}) {
  const res = await request(url, {
    ...init,
    method: "POST",
    body: JSON.stringify(body),
    headers: { "Content-Type": "application/json", Accept: "application/json", ...(init.headers || {}) },
  });
  return (await res.json()) as T;
}

export async function getText(url: string, init: RequestInit & { timeoutMs?: number } = {}) {
  const res = await request(url, { ...init, headers: { Accept: "text/html", ...(init.headers || {}) } });
  return res.text();
}

/** Small pause between paged requests so we never hammer a careers site. */
export const pause = (ms = 400) => new Promise((r) => setTimeout(r, ms));

export function slugify(s: string) {
  return s
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^A-Za-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function decodeEntities(s: string) {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .trim();
}

/** Turns a parseable date string into an ISO date, or undefined. */
export function toIso(d: string | undefined | null): string | undefined {
  if (!d) return undefined;
  const t = Date.parse(d);
  return Number.isNaN(t) ? undefined : new Date(t).toISOString();
}
