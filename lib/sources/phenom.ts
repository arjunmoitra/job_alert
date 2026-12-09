import { SEARCH_TERMS } from "../match";
import type { RawJob } from "../types";
import { pause, postJson, slugify, toIso } from "./http";

interface PhenomJob {
  jobId?: string;
  reqId?: string;
  jobSeqNo?: string;
  title?: string;
  cityStateCountry?: string;
  location?: string;
  city?: string;
  country?: string;
  postedDate?: string;
  applyUrl?: string;
}

/**
 * Phenom career sites (RBC) load their search results from a `/widgets` JSON endpoint.
 * We ask it the same question the search box does, once per search term, newest first.
 */
export async function fetchPhenom(p: Record<string, string>): Promise<RawJob[]> {
  const out = new Map<string, RawJob>();
  for (const term of SEARCH_TERMS) {
    const body = {
      lang: p.lang,
      deviceType: "desktop",
      country: p.country,
      pageName: "search-results",
      ddoKey: "refineSearch",
      sortBy: "Most recent",
      subsearch: "",
      from: 0,
      jobs: true,
      counts: true,
      all_fields: ["category", "country", "state", "city", "type"],
      size: 50,
      clearAll: false,
      jdsource: "facets",
      isSliderEnable: false,
      pageId: "page20",
      siteType: "external",
      keywords: term,
      global: true,
      selected_fields: {},
      refNum: p.refNum,
    };
    const data = await postJson<{ refineSearch?: { data?: { jobs?: PhenomJob[] } } }>(`${p.origin}/widgets`, body);
    for (const j of data.refineSearch?.data?.jobs ?? []) {
      const id = j.jobId || j.reqId || j.jobSeqNo;
      if (!id || !j.title || out.has(id)) continue;
      out.set(id, {
        sourceId: id,
        title: j.title,
        location: j.cityStateCountry || j.location || [j.city, j.country].filter(Boolean).join(", "),
        url: `${p.origin}/${p.sitePath}/job/${encodeURIComponent(id)}/${slugify(j.title)}`,
        postedAt: toIso(j.postedDate),
      });
    }
    await pause();
  }
  return [...out.values()];
}
