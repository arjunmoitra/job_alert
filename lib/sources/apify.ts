import type { RawJob } from "../types";
import { FetchError, toIso } from "./http";

const ACTOR = "memo23~career-site-ats-jobs-api";

interface ApifyJob {
  globalId?: string;
  jobId?: string;
  title?: string;
  location?: string;
  publishedAt?: string;
  jobUrl?: string;
  applyUrl?: string;
  descriptionText?: string;
}

export function apifyConfigured() {
  return Boolean(process.env.APIFY_TOKEN);
}

/**
 * Fallback: runs the multi-ATS Apify actor against a company's board and waits for the results.
 * Costs a fraction of a cent per job on Apify's free plan. Needs APIFY_TOKEN.
 */
export async function fetchViaApify(boardUrl: string): Promise<RawJob[]> {
  const token = process.env.APIFY_TOKEN;
  if (!token) throw new FetchError("Apify fallback is off (APIFY_TOKEN not set)");

  const res = await fetch(
    `https://api.apify.com/v2/acts/${ACTOR}/run-sync-get-dataset-items?timeout=150&clean=true`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ startUrls: [boardUrl], maxItems: 100, includeDescription: true }),
      signal: AbortSignal.timeout(170_000),
      cache: "no-store",
    },
  );
  if (!res.ok) throw new FetchError(`Apify answered HTTP ${res.status}`, res.status);
  const items = (await res.json()) as ApifyJob[];
  return items
    .filter((j) => j.title && (j.jobUrl || j.applyUrl))
    .map((j) => ({
      sourceId: j.globalId || j.jobId || (j.jobUrl as string),
      title: j.title as string,
      location: j.location ?? "",
      url: (j.jobUrl || j.applyUrl) as string,
      postedAt: toIso(j.publishedAt),
      description: j.descriptionText,
    }));
}
