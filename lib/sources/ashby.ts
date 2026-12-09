import { htmlToText } from "../experience";
import type { RawJob } from "../types";
import { getJson, toIso } from "./http";

interface AshbyJob {
  id: string;
  title: string;
  location?: string;
  secondaryLocations?: { location?: string }[];
  isRemote?: boolean;
  publishedAt?: string;
  jobUrl: string;
  isListed?: boolean;
  descriptionPlain?: string;
  descriptionHtml?: string;
}

/** Ashby (Wealthsimple) publishes an official, public job board API. */
export async function fetchAshby(p: Record<string, string>): Promise<RawJob[]> {
  const data = await getJson<{ jobs?: AshbyJob[] }>(
    `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(p.board)}`,
  );
  return (data.jobs ?? [])
    .filter((j) => j.isListed !== false)
    .map((j) => ({
      sourceId: j.id,
      title: j.title,
      location: [j.location, ...(j.secondaryLocations ?? []).map((s) => s.location)].filter(Boolean).join(" · "),
      url: j.jobUrl,
      postedAt: toIso(j.publishedAt),
      description: j.descriptionPlain || htmlToText(j.descriptionHtml),
    }));
}
