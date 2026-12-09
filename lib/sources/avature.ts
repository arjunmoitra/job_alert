import type { RawJob } from "../types";
import { decodeEntities, getText, pause } from "./http";

const PAGE_SIZE = 20;
const MAX_PAGES = 8;

/**
 * Avature career sites (National Bank) render search results as an HTML table, newest first
 * with `jobSort=postingDate`. The listing has no dates; each job page's "Posting date" is read in details.ts.
 */
export async function fetchAvature(p: Record<string, string>): Promise<RawJob[]> {
  const out = new Map<string, RawJob>();
  for (let page = 0; page < MAX_PAGES; page++) {
    const qs = new URLSearchParams({ jobRecordsPerPage: String(PAGE_SIZE), jobSort: "postingDate", jobOffset: String(page * PAGE_SIZE) });
    const html = await getText(`${p.origin}${p.searchPath}?${qs}`);
    const rows = html.split(/<tr[\s>]/).slice(1);
    let fresh = 0;
    for (const row of rows) {
      const link = row.match(/<a[^>]*href="([^"]*\/JobDetail\/[^"]+)"[^>]*>([\s\S]*?)<\/a>/);
      if (!link) continue;
      const id = (link[1].match(/\/(\d+)\/?$/) || [])[1] || link[1];
      if (out.has(id)) continue;
      const location = (row.match(/data-th="Location\(s\)"[^>]*>([\s\S]*?)<\/td>/) || [])[1] ?? "";
      out.set(id, {
        sourceId: id,
        title: decodeEntities(link[2].replace(/<[^>]+>/g, "").replace(/\s+/g, " ")),
        location: decodeEntities(location.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ")),
        url: link[1].startsWith("http") ? link[1] : `${p.origin}${link[1]}`,
      });
      fresh++;
    }
    if (fresh === 0) break;
    await pause();
  }
  return [...out.values()];
}
