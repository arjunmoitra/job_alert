import type { CompanyConfig } from "../companies";
import { htmlToText, pageText } from "../experience";
import type { RawJob } from "../types";
import { getJson, getText } from "./http";

interface OracleDetail {
  items?: {
    ExternalDescriptionStr?: string;
    ExternalQualificationsStr?: string;
    ExternalResponsibilitiesStr?: string;
    CorporateDescriptionStr?: string;
  }[];
}

/**
 * Full text of one posting, read from the same place the company's job page gets it.
 * Only called for new, recent postings that matched, so it's a handful of requests per company per day.
 */
export async function fetchDescription(c: CompanyConfig, job: RawJob): Promise<string> {
  if (job.description) return job.description; // Ashby and Apify include it in the list
  const p = c.params;
  switch (c.platform) {
    case "workday": {
      if (!job.detailRef) return "";
      const data = await getJson<{ jobPostingInfo?: { jobDescription?: string } }>(
        `https://${p.host}/wday/cxs/${p.tenant}/${p.site}${job.detailRef}`,
      );
      return htmlToText(data.jobPostingInfo?.jobDescription);
    }
    case "oracle": {
      const finder = `ById;Id=%22${encodeURIComponent(job.sourceId)}%22,siteNumber=${p.siteNumber}`;
      const data = await getJson<OracleDetail>(
        `${p.host}/hcmRestApi/resources/latest/recruitingCEJobRequisitionDetails?expand=all&onlyData=true&finder=${finder}`,
      );
      const d = data.items?.[0];
      return [d?.ExternalDescriptionStr, d?.ExternalResponsibilitiesStr, d?.ExternalQualificationsStr]
        .map(htmlToText)
        .join("\n");
    }
    case "phenom":
    case "successfactors":
      return pageText(await getText(job.url));
    default:
      return "";
  }
}
