import type { RawJob } from "../types";
import { decodeEntities, getText, pause, toIso } from "./http";

const PAGE_SIZE = 25;
const MAX_PAGES = 24;

/**
 * SAP SuccessFactors career sites (EY, Scotiabank) render search results as an HTML table.
 * Their keyword box is unreliable, so we page through the newest postings for the location
 * and let our own matcher pick the relevant roles.
 */
export async function fetchSuccessFactors(p: Record<string, string>): Promise<RawJob[]> {
  const out = new Map<string, RawJob>();
  let total = Infinity;
  for (let page = 0; page < MAX_PAGES && page * PAGE_SIZE < total; page++) {
    const qs = new URLSearchParams({
      q: "",
      sortColumn: "referencedate",
      sortDirection: "desc",
      startrow: String(page * PAGE_SIZE),
    });
    if (p.location) qs.set("locationsearch", p.location);
    const html = await getText(`${p.origin}${p.searchPath}?${qs}`);

    const totalMatch = html.match(/of\s*<b>\s*([\d,]+)\s*<\/b>/);
    if (totalMatch) total = Number(totalMatch[1].replace(/,/g, ""));

    const rows = html.split(/<tr[^>]*class="data-row[^"]*"/).slice(1);
    if (rows.length === 0) break;
    for (const row of rows) {
      const link = row.match(/<a[^>]*href="([^"]+)"[^>]*class="jobTitle-link[^"]*"[^>]*>([^<]+)<\/a>/);
      if (!link) continue;
      const href = link[1];
      const id = (href.match(/\/(\d+)\/?$/) || [])[1] || href;
      if (out.has(id)) continue;
      // Some sites (Wawanesa) nest the location span; take the first span that holds text.
      const location =
        (row.match(/<span class="jobLocation">\s*([^<]*[^<\s])/) || row.match(/<span class="jobLocation[^"]*">\s*([^<]*[^<\s])/) || [])[1] || "";
      const date = (row.match(/<span class="jobDate[^"]*">\s*([^<]+)/) || [])[1];
      out.set(id, {
        sourceId: id,
        title: decodeEntities(link[2]),
        location: decodeEntities(location.replace(/\s+/g, " ")),
        url: href.startsWith("http") ? href : `${p.origin}${href}`,
        postedAt: toIso(date?.trim()),
      });
    }
    await pause();
  }
  return [...out.values()];
}
