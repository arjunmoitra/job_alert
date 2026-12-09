export type Platform =
  | "phenom"
  | "successfactors"
  | "ashby"
  | "oracle"
  | "workday"
  | "rss"
  | "jibe"
  | "amazon"
  | "eightfold"
  | "ultipro"
  | "avature"
  | "apify";

export type RoleGroup = "ds-ml" | "quant-risk" | "data-eng" | "analyst" | "swe";
export type Level = "entry" | "mid" | "senior";
export type JobStatus = "new" | "saved" | "applied" | "hidden";

/** A posting as it comes out of a fetcher, before matching and storage. */
export interface RawJob {
  sourceId: string;
  title: string;
  location: string;
  url: string;
  postedAt?: string; // ISO date, when the source gives one
  /** Full posting text, when the list endpoint already includes it (Ashby, Apify). Never stored. */
  description?: string;
  /** Platform-specific pointer to the posting's detail endpoint (Workday's externalPath). */
  detailRef?: string;
}

/** Years of experience a posting asks for. `years` is what the filter uses (the average of a range). */
export interface Experience {
  years: number;
  min: number;
  max: number | null;
  text: string; // as written in the posting, e.g. "2-4 years"
}

/** A posting as stored and shown in the feed. */
export interface Job extends Omit<RawJob, "description"> {
  id: string; // `${companyId}:${sourceId}`
  companyId: string;
  company: string;
  groups: RoleGroup[];
  level: Level;
  source: "direct" | "apify";
  status: JobStatus;
  firstSeenAt: string;
  lastSeenAt: string;
  closedAt?: string; // set when the posting disappears from the company's board
  /** undefined = not read yet; null = the posting doesn't state a number. */
  experience?: Experience | null;
  /** Parser version that produced `experience`; older versions get re-read while the posting is recent. */
  experienceParser?: number;
  /** Set when a rule hides the posting from the inbox. */
  excluded?: "experience";
}

export type RunStatus = "ok" | "fallback" | "failed" | "skipped";

export interface CompanyRun {
  companyId: string;
  status: RunStatus;
  method: "direct" | "apify" | "none";
  at: string;
  scanned: number;
  matched: number;
  added: number;
  /** Matching postings skipped because they were published more than MAX_AGE_DAYS ago. */
  tooOld?: number;
  /** Matching postings hidden because they ask for more than MAX_YEARS. */
  tooSenior?: number;
  error?: string;
  directError?: string;
}

export interface State {
  version: 1;
  jobs: Record<string, Job>;
  runs: Record<string, CompanyRun>;
  lastRunAt?: string;
}
