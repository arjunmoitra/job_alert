import type { Platform } from "./types";

export interface CompanyConfig {
  id: string;
  name: string;
  enabled: boolean;
  platform: Platform;
  /** Platform-specific settings for the direct fetcher. */
  params: Record<string, string>;
  /** Board URL handed to the Apify actor when the direct fetch fails (or is the only option). */
  apifyUrl?: string;
  /** Public careers page, shown when nothing works so you can check by hand. */
  careersUrl: string;
  /** Where to set up the site's own email job alerts, as a backup channel. */
  alertsUrl?: string;
  /** Brand color for the avatar in the feed. */
  color: string;
}

/**
 * Add, remove or toggle companies here. Each platform has its own fetcher in lib/sources.
 * Companies whose direct feed blocks cloud servers use platform "apify" or rely on the fallback.
 */
export const COMPANIES: CompanyConfig[] = [
  {
    id: "rbc",
    name: "RBC",
    enabled: true,
    platform: "phenom",
    params: { origin: "https://jobs.rbc.com", sitePath: "ca/en", refNum: "RBCAA0088", lang: "en_ca", country: "ca" },
    apifyUrl: "https://jobs.rbc.com/ca/en",
    careersUrl: "https://jobs.rbc.com/ca/en",
    color: "#005DAA",
  },
  {
    id: "cibc",
    name: "CIBC",
    enabled: true,
    platform: "workday",
    params: { host: "cibc.wd3.myworkdayjobs.com", tenant: "cibc", site: "search" },
    apifyUrl: "https://cibc.wd3.myworkdayjobs.com/en-US/search",
    careersUrl: "https://cibc.wd3.myworkdayjobs.com/en-US/search",
    alertsUrl: "https://cibc.wd3.myworkdayjobs.com/en-US/search",
    color: "#C41F3E",
  },
  {
    id: "manulife",
    name: "Manulife",
    enabled: true,
    platform: "workday",
    params: { host: "manulife.wd3.myworkdayjobs.com", tenant: "manulife", site: "MFCJH_Jobs" },
    apifyUrl: "https://manulife.wd3.myworkdayjobs.com/en-US/MFCJH_Jobs",
    careersUrl: "https://manulife.wd3.myworkdayjobs.com/en-US/MFCJH_Jobs",
    color: "#00A758",
  },
  {
    id: "ey",
    name: "EY",
    enabled: true,
    platform: "successfactors",
    params: { origin: "https://careers.ey.com", searchPath: "/ey/search/", location: "Canada" },
    apifyUrl: "https://careers.ey.com",
    careersUrl: "https://careers.ey.com/ey/search/?locationsearch=Canada",
    color: "#2E2E38",
  },
  {
    id: "kpmg",
    name: "KPMG",
    enabled: true,
    platform: "jibe",
    params: { origin: "https://careers.kpmg.ca", jobPath: "/professionals/jobs" },
    apifyUrl: "https://careers.kpmg.ca/professionals/jobs",
    careersUrl: "https://careers.kpmg.ca/professionals/jobs",
    alertsUrl: "https://careers.kpmg.ca/professionals",
    color: "#00338D",
  },
  {
    id: "wealthsimple",
    name: "Wealthsimple",
    enabled: true,
    platform: "ashby",
    params: { board: "wealthsimple" },
    apifyUrl: "https://jobs.ashbyhq.com/wealthsimple",
    careersUrl: "https://jobs.ashbyhq.com/wealthsimple",
    color: "#111111",
  },
  {
    id: "definity",
    name: "Definity",
    enabled: true,
    platform: "oracle",
    params: { host: "https://hdks.fa.ca2.oraclecloud.com", siteNumber: "CX_1", siteName: "Careers-Definity" },
    apifyUrl: "https://hdks.fa.ca2.oraclecloud.com/hcmUI/CandidateExperience/en/sites/Careers-Definity/jobs",
    careersUrl: "https://careers.definityfinancial.com/jobs",
    color: "#6B2C91",
  },
  {
    id: "bnp",
    name: "BNP Paribas",
    enabled: true,
    platform: "rss",
    params: { feedUrl: "https://www.bnpparibas.ca/en/jobs/feed/", location: "Montreal, Quebec, Canada" },
    apifyUrl: "https://group.bnpparibas/en/careers/all-job-offers/canada",
    careersUrl: "https://group.bnpparibas/en/careers/all-job-offers/digital-transformation-and-data/canada",
    alertsUrl: "https://group.bnpparibas/en/careers/all-job-offers/canada",
    color: "#00915A",
  },
  {
    id: "amazon",
    name: "Amazon",
    enabled: true,
    platform: "amazon",
    params: { country: "CAN" },
    careersUrl: "https://www.amazon.jobs/en/search?normalized_country_code%5B%5D=CAN&sort=recent",
    alertsUrl: "https://www.amazon.jobs/en/job_categories",
    color: "#232F3E",
  },
  {
    id: "nbc",
    name: "National Bank",
    enabled: true,
    platform: "avature",
    params: { origin: "https://emplois.bnc.ca", searchPath: "/en_CA/careers/SearchJobs/" },
    careersUrl: "https://emplois.bnc.ca/en_CA/careers/SearchJobs/?jobSort=postingDate",
    color: "#E41C23",
  },
  {
    id: "morganstanley",
    name: "Morgan Stanley",
    enabled: true,
    platform: "eightfold",
    params: { origin: "https://morganstanley.eightfold.ai", domain: "morganstanley.com", location: "Canada" },
    careersUrl: "https://morganstanley.eightfold.ai/careers?location=Montreal",
    color: "#002B51",
  },
  {
    id: "cooperators",
    name: "Co-operators",
    enabled: true,
    platform: "ultipro",
    params: {
      origin: "https://recruiting.ultipro.com",
      tenant: "COO5000COOP",
      board: "163383cc-cbae-4201-956e-c5e437bbfeb3",
    },
    careersUrl: "https://recruiting.ultipro.com/COO5000COOP/JobBoard/163383cc-cbae-4201-956e-c5e437bbfeb3/?q=&o=postedDateDesc",
    color: "#00843D",
  },
  {
    id: "wawanesa",
    name: "Wawanesa",
    enabled: true,
    platform: "successfactors",
    params: { origin: "https://jobs.wawanesa.com", searchPath: "/search/" },
    careersUrl: "https://jobs.wawanesa.com/search/?q=&sortColumn=referencedate&sortDirection=desc",
    color: "#A6192E",
  },
  {
    id: "infotech",
    name: "Info-Tech",
    enabled: true,
    platform: "ultipro",
    params: {
      origin: "https://recruiting.ultipro.ca",
      tenant: "INF5000IFTC",
      board: "2526a5be-e33e-4de9-90ae-3b23d42b9441",
    },
    careersUrl: "https://recruiting.ultipro.ca/INF5000IFTC/JobBoard/2526a5be-e33e-4de9-90ae-3b23d42b9441/?q=&o=postedDateDesc",
    color: "#1C3F94",
  },
  {
    // Works today; switch `enabled` to true to include it.
    id: "scotiabank",
    name: "Scotiabank",
    enabled: false,
    platform: "successfactors",
    params: { origin: "https://jobs.scotiabank.com", searchPath: "/search/", location: "" },
    apifyUrl: "https://jobs.scotiabank.com",
    careersUrl: "https://jobs.scotiabank.com",
    color: "#EC111A",
  },
];

export const ENABLED = COMPANIES.filter((c) => c.enabled);

export function companyById(id: string) {
  return COMPANIES.find((c) => c.id === id);
}
