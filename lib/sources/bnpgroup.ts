import type { RawJob } from "../types";
import { decodeEntities, getText, pause } from "./http";

const MAX_PAGES = 15;

/**
 * BNP Paribas lists every country's openings on group.bnpparibas as server-rendered cards,
 * ten per page (`?page=2`, `?page=3`, ...). Each card holds the contract type, title and city.
 * The listing has no dates; the job page's "Last update" date is read later in details.ts.
 */
export async function fetchBnpGroup(p: Record<string, string>): Promise<RawJob[]> {
  const out = new Map<string, RawJob>();
  for (let page = 1; page <= MAX_PAGES; page++) {
    const url = page === 1 ? p.listUrl : `${p.listUrl}?page=${page}`;
    const html = await getText(url);
    const cards = html.split(/<article[^>]*class="[^"]*card-offer/).slice(1);
    let fresh = 0;
    for (const card of cards) {
      const href = (card.match(/<a[^>]*href="([^"]*\/careers\/job-offer\/[^"#?]+)"/) || [])[1];
      const title = (card.match(/<h3[^>]*>([\s\S]*?)<\/h3>/) || [])[1];
      if (!href || !title) continue;
      const slug = href.split("/job-offer/")[1];
      if (out.has(slug)) continue;
      const location = (card.match(/class="offer-location"[^>]*>([\s\S]*?)<\/div>/) || [])[1] ?? "";
      out.set(slug, {
        sourceId: slug,
        title: decodeEntities(title.replace(/<[^>]+>/g, "").trim()),
        location: decodeEntities(location.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()),
        url: href.startsWith("http") ? href : `https://group.bnpparibas${href}`,
      });
      fresh++;
    }
    if (fresh === 0) break; // past the last page
    await pause();
  }
  return [...out.values()];
}
