import { htmlToText } from "../experience";
import type { RawJob } from "../types";
import { decodeEntities, getText, pause, toIso } from "./http";

const MAX_PAGES = 3;

function tag(item: string, name: string): string | undefined {
  const m = item.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`));
  if (!m) return undefined;
  return m[1].replace(/^\s*<!\[CDATA\[/, "").replace(/\]\]>\s*$/, "").trim();
}

/**
 * A careers site's own RSS feed of job posts (BNP Paribas Canada publishes one on bnpparibas.ca).
 * Newest first, with the publish date and the full posting text, so no extra page loads are needed.
 * WordPress feeds page with `?paged=2`; we stop once a page adds nothing new.
 */
export async function fetchRss(p: Record<string, string>): Promise<RawJob[]> {
  const out = new Map<string, RawJob>();
  for (let page = 1; page <= MAX_PAGES; page++) {
    let xml: string;
    try {
      xml = await getText(page === 1 ? p.feedUrl : `${p.feedUrl}?paged=${page}`);
    } catch (e) {
      if (page === 1) throw e;
      break; // WordPress answers 404 past the last page
    }
    let fresh = 0;
    for (const item of xml.split("<item>").slice(1)) {
      const link = tag(item, "link");
      const title = tag(item, "title");
      if (!link || !title || out.has(link)) continue;
      out.set(link, {
        sourceId: link.replace(/\/$/, "").split("/").pop() || link,
        title: decodeEntities(title),
        location: p.location ?? "",
        url: link,
        postedAt: toIso(tag(item, "pubDate")),
        description: htmlToText(tag(item, "content:encoded") ?? tag(item, "description")),
      });
      fresh++;
    }
    if (fresh === 0) break;
    await pause();
  }
  return [...out.values()];
}
