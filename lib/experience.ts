import type { Experience } from "./types";

const WORDS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, sept: 7, huit: 8, neuf: 9, dix: 10,
};

// Digits may follow letters when a site glues list items together ("required3-5 years");
// spelled-out numbers need a word boundary so "often" or "someone" never count.
const N = String.raw`((?<![\d.,])\d{1,2}(?:[.,]5)?|\b(?:one|two|three|four|five|six|seven|eight|nine|ten|une?|deux|trois|quatre|cinq|sept|huit|neuf|dix)\b)`;
const UNIT = String.raw`(?:years?|yrs?|ans|ann[ée]es)`;
const RANGE = new RegExp(String.raw`${N}\s*(?:-|–|—|to|à)\s*${N}\s*\+?\s*${UNIT}`, "gi");
const SINGLE = new RegExp(String.raw`${N}\s*\+?\s*(?:or more\s+|plus\s+|\(\d+\)\s*)?${UNIT}`, "gi");
const EXPERIENCE_WORD = /exp[ée]rien/i;

function toNumber(s: string): number {
  const w = WORDS[s.toLowerCase()];
  return w ?? Number(s.replace(",", "."));
}

/** The match only counts when it's clearly about experience, e.g. "3+ years of experience" or "experience: 2-4 years". */
function aboutExperience(text: string, start: number, end: number): boolean {
  const after = text.slice(end, end + 80);
  const before = text.slice(Math.max(0, start - 40), start);
  if (/^\s*(ago|old|of age)\b/i.test(after)) return false;
  // "over the next 3 years", "in the past 5 years": time spans, not requirements
  if (/\b(next|past|last|first|within|every)\s*$/i.test(before)) return false;
  if (EXPERIENCE_WORD.test(after) || EXPERIENCE_WORD.test(before)) return true;
  // Requirement wording without the word "experience": "7+ years in reliability engineering",
  // "Five or more years of Python", "3 years working with data".
  return REQUIREMENT_FOLLOWS.test(after);
}

const REQUIREMENT_FOLLOWS =
  /^\s*['’]?\s*(of|in|working|as|with|building|leading|developing|designing|doing|hands-on|professional|industry|relevant|related|progressive)\b/i;

/**
 * Reads the years of experience a posting asks for.
 * A range like "2-4 years" becomes its average (3); "3+ years" or "at least 3 years" becomes 3.
 * Uses the first requirement in the text, which is normally the main one in the qualifications.
 * Returns null when the posting doesn't state a number.
 */
export function parseExperience(text: string | undefined): Experience | null {
  if (!text) return null;
  const found: { index: number; exp: Experience }[] = [];
  const taken: [number, number][] = [];

  for (const m of text.matchAll(RANGE)) {
    const start = m.index ?? 0;
    const end = start + m[0].length;
    const a = toNumber(m[1]);
    const b = toNumber(m[2]);
    if (!(a >= 0 && b > a && b <= 20)) continue;
    taken.push([start, end]);
    if (!aboutExperience(text, start, end)) continue;
    found.push({ index: start, exp: { years: (a + b) / 2, min: a, max: b, text: m[0].trim() } });
  }

  for (const m of text.matchAll(SINGLE)) {
    const start = m.index ?? 0;
    const end = start + m[0].length;
    if (taken.some(([s, e]) => start < e && end > s)) continue;
    const n = toNumber(m[1]);
    if (!(n > 0 && n <= 20)) continue;
    if (!aboutExperience(text, start, end)) continue;
    found.push({ index: start, exp: { years: n, min: n, max: null, text: m[0].trim() } });
  }

  if (found.length === 0) return null;
  found.sort((x, y) => x.index - y.index);
  return found[0].exp;
}

/** Bumped when the parser or the text cleaning changes, so recent postings get read again. */
export const EXPERIENCE_PARSER_VERSION = 4;

const NAMED: Record<string, string> = {
  nbsp: " ", amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", plus: "+",
  rsquo: "'", lsquo: "'", rdquo: '"', ldquo: '"', ndash: "–", mdash: "—", hellip: "…", bull: "•",
};

function codePoint(n: number, fallback: string): string {
  return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : fallback;
}

/**
 * Turns HTML into plain text good enough for reading requirements.
 * Decodes every numeric entity: Workday writes "3+ years" as "3&#43; years".
 */
export function htmlToText(html: string | undefined | null, pass = 0): string {
  if (!html) return "";
  const text = html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<br\s*\/?>|<\/(p|li|div|h\d)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&#x([0-9a-f]{1,6});/gi, (m, h) => codePoint(parseInt(h, 16), m))
    .replace(/&#(\d{1,7});/g, (m, n) => codePoint(Number(n), m))
    .replace(/&(\w+);/g, (m, name: string) => NAMED[name.toLowerCase()] ?? m)
    .replace(/\u00a0/g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/\s*\n\s*/g, "\n")
    .trim();
  // Some pages (RBC) embed the posting as entity-encoded HTML, so decoding reveals more tags.
  return pass === 0 && /<\/?[a-z][^>]*>/i.test(text) ? htmlToText(text, 1) : text;
}

/**
 * Text of a job page: any JSON "description" fields the page embeds (Phenom puts the posting there)
 * plus the visible text.
 */
export function pageText(html: string): string {
  const parts: string[] = [];
  for (const m of html.matchAll(/"description"\s*:\s*"((?:[^"\\]|\\.){40,})"/g)) {
    try {
      parts.push(htmlToText(JSON.parse(`"${m[1]}"`)));
    } catch {
      /* not valid JSON text; skip */
    }
  }
  parts.push(htmlToText(html));
  return parts.join("\n");
}
