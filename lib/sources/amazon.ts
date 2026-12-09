import type { RawJob } from "../types";
import { getJson, pause, toIso } from "./http";

const PAGE_SIZE = 100;
const MAX_PAGES = 5;
const STOP_AFTER_DAYS = 14;

interface AmazonJob {
  id_icims: string;
  title: string;
  normalized_location?: string;
  location?: string;
  job_path: string;
  posted_date?: string;
  description?: string;
  basic_qualifications?: string;
  preferred_qualifications?: string;
}

/**
 * amazon.jobs serves its own search as JSON (search.json), newest first, with the full posting.
 * Basic qualifications go first in the text so the experience parser reads the requirement.
 */
export async function fetchAmazon(p: Record<string, string>): Promise<RawJob[]> {
  const out = new Map<string, RawJob>();
  const cutoff = Date.now() - STOP_AFTER_DAYS * 86_400_000;
  for (let page = 0; page < MAX_PAGES; page++) {
    const qs = new URLSearchParams({ result_limit: String(PAGE_SIZE), offset: String(page * PAGE_SIZE), sort: "recent" });
    qs.append("normalized_country_code[]", p.country ?? "CAN");
    const body = await getJson<{ jobs?: AmazonJob[] }>(`https://www.amazon.jobs/en/search.json?${qs}`);
    const jobs = body.jobs ?? [];
    let older = false;
    for (const j of jobs) {
      const postedAt = toIso(j.posted_date?.replace(/\s+/g, " "));
      if (postedAt && Date.parse(postedAt) < cutoff) older = true;
      if (out.has(j.id_icims)) continue;
      out.set(j.id_icims, {
        sourceId: j.id_icims,
        title: j.title,
        location: j.normalized_location || j.location || "",
        url: `https://www.amazon.jobs${j.job_path}`,
        postedAt,
        description: [j.basic_qualifications, j.preferred_qualifications, j.description].filter(Boolean).join("\n"),
      });
    }
    if (older || jobs.length < PAGE_SIZE) break;
    await pause();
  }
  return [...out.values()];
}
