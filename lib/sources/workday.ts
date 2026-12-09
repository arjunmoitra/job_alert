import { SEARCH_TERMS } from "../match";
import type { RawJob } from "../types";
import { pause, postJson } from "./http";

interface WorkdayPosting {
  title: string;
  externalPath: string;
  locationsText?: string;
  postedOn?: string;
  bulletFields?: string[];
}

/** Workday shows "Posted Today", "Posted 3 Days Ago", "Posted 30+ Days Ago". */
function postedOnToIso(postedOn?: string): string | undefined {
  if (!postedOn) return undefined;
  const now = Date.now();
  const day = 86_400_000;
  if (/today/i.test(postedOn)) return new Date(now).toISOString();
  if (/yesterday/i.test(postedOn)) return new Date(now - day).toISOString();
  const n = postedOn.match(/(\d+)\+?\s*days?/i);
  return n ? new Date(now - Number(n[1]) * day).toISOString() : undefined;
}

/**
 * Workday career sites (Manulife, CIBC) load results from the `/wday/cxs/.../jobs` endpoint.
 * Some companies' Workday instances refuse cloud servers (HTTP 429); the run then falls back to Apify.
 */
export async function fetchWorkday(p: Record<string, string>): Promise<RawJob[]> {
  const out = new Map<string, RawJob>();
  const api = `https://${p.host}/wday/cxs/${p.tenant}/${p.site}/jobs`;
  for (const term of SEARCH_TERMS) {
    for (let offset = 0; offset < 40; offset += 20) {
      const data = await postJson<{ total?: number; jobPostings?: WorkdayPosting[] }>(api, {
        appliedFacets: {},
        limit: 20,
        offset,
        searchText: term,
      });
      const postings = data.jobPostings ?? [];
      for (const j of postings) {
        const id = j.bulletFields?.[0] || j.externalPath;
        if (out.has(id)) continue;
        out.set(id, {
          sourceId: id,
          title: j.title,
          location: j.locationsText ?? "",
          url: `https://${p.host}/en-US/${p.site}${j.externalPath}`,
          postedAt: postedOnToIso(j.postedOn),
          detailRef: j.externalPath,
        });
      }
      await pause();
      if (postings.length < 20) break;
    }
  }
  return [...out.values()];
}
