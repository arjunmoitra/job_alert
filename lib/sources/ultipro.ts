import type { RawJob } from "../types";
import { pause, postJson } from "./http";

const PAGE_SIZE = 50;
const MAX_PAGES = 6;
const STOP_AFTER_DAYS = 14;

interface Opportunity {
  Id: string;
  Title: string;
  PostedDate?: string;
  Locations?: {
    LocalizedDescription?: string | null;
    Address?: { City?: string; State?: { Code?: string; Name?: string }; Country?: { Code?: string; Name?: string } };
  }[];
}

function place(l: NonNullable<Opportunity["Locations"]>[number]): string {
  const a = l.Address;
  const parts = [a?.City, a?.State?.Code ?? a?.State?.Name, a?.Country?.Name ?? a?.Country?.Code].filter(Boolean);
  return parts.length ? parts.join(", ") : l.LocalizedDescription ?? "";
}

/**
 * UKG (UltiPro) job boards (Co-operators, Info-Tech) load results from the board's own
 * `LoadSearchResults`, newest first. The description is read from each posting's page in details.ts.
 */
export async function fetchUltipro(p: Record<string, string>): Promise<RawJob[]> {
  const out = new Map<string, RawJob>();
  const cutoff = Date.now() - STOP_AFTER_DAYS * 86_400_000;
  const board = `${p.origin}/${p.tenant}/JobBoard/${p.board}`;
  for (let page = 0; page < MAX_PAGES; page++) {
    const body = await postJson<{ opportunities?: Opportunity[]; totalCount?: number }>(
      `${board}/JobBoardView/LoadSearchResults`,
      {
        opportunitySearch: {
          Top: PAGE_SIZE,
          Skip: page * PAGE_SIZE,
          QueryString: "",
          OrderBy: [{ Value: "postedDateDesc", PropertyName: "PostedDate", Ascending: false }],
          Filters: [
            { t: "TermsSearchFilterDto", fieldName: 4, extra: null, values: [] },
            { t: "TermsSearchFilterDto", fieldName: 5, extra: null, values: [] },
            { t: "TermsSearchFilterDto", fieldName: 6, extra: null, values: [] },
          ],
        },
        matchCriteria: { PreferredJobs: [], Educations: [], LicenseAndCertifications: [], Skills: [], hasNoLicenses: false, SkippedSkills: [] },
      },
    );
    const list = body.opportunities ?? [];
    if (list.length === 0) break;
    let older = false;
    for (const o of list) {
      if (o.PostedDate && Date.parse(o.PostedDate) < cutoff) older = true;
      if (out.has(o.Id)) continue;
      out.set(o.Id, {
        sourceId: o.Id,
        title: o.Title,
        location: [...new Set((o.Locations ?? []).map(place).filter(Boolean))].join("; "),
        url: `${board}/OpportunityDetail?opportunityId=${o.Id}`,
        postedAt: o.PostedDate,
      });
    }
    if (older || (page + 1) * PAGE_SIZE >= (body.totalCount ?? 0)) break;
    await pause();
  }
  return [...out.values()];
}
