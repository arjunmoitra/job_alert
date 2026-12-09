import type { RawJob } from "../types";
import { getJson, pause, toIso } from "./http";

const PAGE_SIZE = 100;
const MAX_PAGES = 6;
const STOP_AFTER_DAYS = 14;

interface JibeJob {
  data: {
    slug: string;
    language?: string;
    title: string;
    description?: string;
    qualifications?: string;
    responsibilities?: string;
    full_location?: string;
    location_name?: string;
    posted_date?: string;
  };
}

/**
 * Career sites built on Jibe (KPMG Canada) load their listings from the site's own `/api/jobs`,
 * newest first, with the posting date and full text. We page until postings get older than two weeks.
 */
export async function fetchJibe(p: Record<string, string>): Promise<RawJob[]> {
  const out = new Map<string, RawJob>();
  const cutoff = Date.now() - STOP_AFTER_DAYS * 86_400_000;
  for (let page = 1; page <= MAX_PAGES; page++) {
    const qs = new URLSearchParams({
      page: String(page),
      limit: String(PAGE_SIZE),
      sortBy: "posted_date",
      descending: "true",
      internal: "false",
      // Jibe filters by language and tags KPMG's postings "en-us"; our default en-CA matches nothing.
      lang: p.lang ?? "en-us",
    });
    const body = await getJson<{ jobs?: JibeJob[] }>(`${p.origin}/api/jobs?${qs}`, {
      headers: { "Accept-Language": "en-US,en;q=0.9" },
    });
    const jobs = body.jobs ?? [];
    if (jobs.length === 0) break;
    let older = false;
    for (const { data: j } of jobs) {
      const postedAt = toIso(j.posted_date);
      if (postedAt && Date.parse(postedAt) < cutoff) older = true;
      if (out.has(j.slug)) continue;
      out.set(j.slug, {
        sourceId: j.slug,
        title: j.title,
        location: j.full_location || j.location_name || "",
        url: `${p.origin}${p.jobPath}/${j.slug}?lang=${j.language ?? "en-us"}`,
        postedAt,
        description: [j.qualifications, j.description, j.responsibilities].filter(Boolean).join("\n"),
      });
    }
    if (older || jobs.length < PAGE_SIZE) break;
    await pause();
  }
  return [...out.values()];
}
