import type { RawJob } from "../types";
import { getJson, pause, toIso } from "./http";

interface OracleReq {
  Id: string;
  Title: string;
  PrimaryLocation?: string;
  PostedDate?: string;
}
interface OracleResponse {
  items?: { TotalJobsCount?: number; requisitionList?: OracleReq[] }[];
}

const LIMIT = 100;

/** Oracle Recruiting Cloud (Definity) exposes the candidate site's own REST endpoint. */
export async function fetchOracle(p: Record<string, string>): Promise<RawJob[]> {
  const out = new Map<string, RawJob>();
  let total = Infinity;
  for (let offset = 0; offset < total && offset < 1000; offset += LIMIT) {
    const finder = `findReqs;siteNumber=${p.siteNumber},limit=${LIMIT},offset=${offset},sortBy=POSTING_DATES_DESC`;
    const url = `${p.host}/hcmRestApi/resources/latest/recruitingCEJobRequisitions?onlyData=true&expand=requisitionList&finder=${finder}`;
    const data = await getJson<OracleResponse>(url);
    const item = data.items?.[0];
    total = item?.TotalJobsCount ?? 0;
    const list = item?.requisitionList ?? [];
    for (const r of list) {
      out.set(r.Id, {
        sourceId: r.Id,
        title: r.Title,
        location: r.PrimaryLocation ?? "",
        url: `${p.host}/hcmUI/CandidateExperience/en/sites/${p.siteName}/job/${r.Id}`,
        postedAt: toIso(r.PostedDate),
      });
    }
    if (list.length < LIMIT) break;
    await pause();
  }
  return [...out.values()];
}
