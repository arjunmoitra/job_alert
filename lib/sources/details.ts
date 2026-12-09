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

const FRENCH_MONTHS: Record<string, string> = {
  janv: "Jan", janvier: "Jan", févr: "Feb", fevr: "Feb", février: "Feb", mars: "Mar", avr: "Apr", avril: "Apr",
  mai: "May", juin: "Jun", juil: "Jul", juillet: "Jul", août: "Aug", aout: "Aug", sept: "Sep", septembre: "Sep",
  oct: "Oct", octobre: "Oct", nov: "Nov", novembre: "Nov", déc: "Dec", dec: "Dec", décembre: "Dec",
};

/**
 * Job pages on SuccessFactors sites show "Date: Sep 14, 2025", "Date: 27 Jun 2026",
 * or on French postings "Date : 9 déc. 2026".
 */
function dateFromText(text: string): string | undefined {
  const m = text.match(
    /\bDate\s*:\s*(\d{1,2}\s+[A-Za-zÀ-ÿ]{3,9}\.?\s+\d{4}|[A-Z][a-z]{2,8} \d{1,2}, \d{4})/,
  );
  if (!m) return undefined;
  const normalized = m[1].replace(/([A-Za-zÀ-ÿ]{3,9})\.?/, (word) => {
    const key = word.replace(".", "").toLowerCase();
    return FRENCH_MONTHS[key] ?? word.replace(".", "");
  });
  return toIso(normalized);
}

/** Avature job pages (National Bank) show "Posting date 26-Feb-2026". */
function postingDateFromText(text: string): string | undefined {
  const m = text.match(/Posting date\s*:?\s*(\d{1,2})-([A-Za-z]{3})-(\d{4})/i);
  return m ? toIso(`${m[1]} ${m[2]} ${m[3]}`) : undefined;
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
    case "eightfold": {
      const data = await getJson<{ data?: { jobDescription?: string } }>(
        `${p.origin}/api/pcsx/position_details?position_id=${job.detailRef ?? job.sourceId}&domain=${p.domain}&hl=en`,
      );
      return { text: htmlToText(data.data?.jobDescription) };
    }
    case "ultipro": {
      // The page embeds the posting as JSON: "Description":"\u003cp\u003e..."
      const html = await getText(job.url);
      const m = html.match(/"Description"\s*:\s*"((?:[^"\\]|\\.)*)"/);
      let text = "";
      try {
        text = m ? htmlToText(JSON.parse(`"${m[1]}"`)) : "";
      } catch {
        text = "";
      }
      return { text: text || pageText(html) };
    }
    case "avature": {
      const text = pageText(await getText(job.url));
      return { text, postedAt: postingDateFromText(text) };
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
