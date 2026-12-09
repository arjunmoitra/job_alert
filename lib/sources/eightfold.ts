import type { RawJob } from "../types";
import { getJson, pause } from "./http";

const MAX_PAGES = 15;
const STOP_AFTER_DAYS = 14;

interface Position {
  id: number;
  name: string;
  locations?: string[];
  postedTs?: number;
  positionUrl?: string;
}

/**
 * Career sites on Eightfold (Morgan Stanley) load results from the site's own `/api/pcsx/search`,
 * ten at a time, newest first. The description comes from `position_details`, read later in details.ts.
 */
export async function fetchEightfold(p: Record<string, string>): Promise<RawJob[]> {
  const out = new Map<string, RawJob>();
  const cutoff = Date.now() - STOP_AFTER_DAYS * 86_400_000;
  let start = 0;
  for (let page = 0; page < MAX_PAGES; page++) {
    const qs = new URLSearchParams({ domain: p.domain, query: "", location: p.location ?? "", start: String(start), sort_by: "timestamp" });
    const body = await getJson<{ data?: { positions?: Position[]; count?: number } }>(`${p.origin}/api/pcsx/search?${qs}`);
    const positions = body.data?.positions ?? [];
    if (positions.length === 0) break;
    let older = false;
    for (const j of positions) {
      const postedAt = j.postedTs ? new Date(j.postedTs * 1000).toISOString() : undefined;
      if (postedAt && Date.parse(postedAt) < cutoff) older = true;
      const id = String(j.id);
      if (out.has(id)) continue;
      out.set(id, {
        sourceId: id,
        title: j.name,
        location: (j.locations ?? []).join("; "),
        url: `${p.origin}${j.positionUrl ?? `/careers/job/${id}`}`,
        postedAt,
        detailRef: id,
      });
    }
    start += positions.length;
    if (older || start >= (body.data?.count ?? 0)) break;
    await pause();
  }
  return [...out.values()];
}
