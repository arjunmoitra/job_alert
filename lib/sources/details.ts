import type { CompanyConfig } from "../companies";
import { htmlToText, pageText } from "../experience";
import type { RawJob } from "../types";
import { getJson, getText, toIso } from "./http";

interface OracleDetail {
  items?: {
    ExternalDescriptionStr?: string;
    ExternalQualificationsStr?: string;
    ExternalResponsibilitiesStr?: string;
    CorporateDescriptionStr?: string;
  }[];
}

export interface PostingDetail {
  text: string;
  /** Publication date found on the posting page, for sites whose search results don't show one (EY). */
  postedAt?: string;
}

/** Job pages on SuccessFactors sites show "Date: Sep 14, 2025" or "Date: 27 Jun 2026". */
function dateFromText(text: string): string | undefined {
  const m = text.match(/\bDate:\s*(\d{1,2} [A-Z][a-z]{2,8} \d{4}|[A-Z][a-z]{2,8} \d{1,2}, \d{4})/);
  return toIso(m?.[1]);
}

/**
 * Full text of one posting, read from the same place the company's job page gets it.
 * Only called for new, recent postings that matched, so it's a handful of requests per company per day.
 */
export async function fetchDescription(c: CompanyConfig, job: RawJob): Promise<PostingDetail> {
  if (job.description) return { text: job.description }; // Ashby and Apify include it in the list
  const p = c.params;
  switch (c.platform) {
    case "workday": {
      if (!job.detailRef) return { text: "" };
      const data = await getJson<{ jobPostingInfo?: { jobDescription?: string } }>(
        `https://${p.host}/wday/cxs/${p.tenant}/${p.site}${job.detailRef}`,
      );
      return { text: htmlToText(data.jobPostingInfo?.jobDescription) };
    }
    case "oracle": {
      const finder = `ById;Id=%22${encodeURIComponent(job.sourceId)}%22,siteNumber=${p.siteNumber}`;
      const data = await getJson<OracleDetail>(
        `${p.host}/hcmRestApi/resources/latest/recruitingCEJobRequisitionDetails?expand=all&onlyData=true&finder=${finder}`,
      );
      const d = data.items?.[0];
      return {
        text: [d?.ExternalDescriptionStr, d?.ExternalResponsibilitiesStr, d?.ExternalQualificationsStr]
          .map(htmlToText)
          .join("\n"),
      };
    }
    case "phenom":
    case "successfactors": {
      const text = pageText(await getText(job.url));
      return { text, postedAt: dateFromText(text) };
    }
    default:
      return { text: "" };
  }
}
