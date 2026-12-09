import "server-only";
import { ENABLED, type CompanyConfig } from "./companies";
import { EXPERIENCE_PARSER_VERSION, parseExperience } from "./experience";
import { classify, isCanada } from "./match";
import { isRecent, MAX_YEARS } from "./rules";
import { fetchDirect } from "./sources";
import { apifyConfigured, fetchViaApify } from "./sources/apify";
import { fetchDescription } from "./sources/details";
import { pause } from "./sources/http";
import { loadState, updateState } from "./store";
import type { CompanyRun, Experience, Job, RawJob, State } from "./types";

const DAY = 86_400_000;
/** A posting missing from the board this long is treated as closed. */
const CLOSE_AFTER_DAYS = 7;
/** Closed postings you never saved or applied to are dropped after this long. */
const PRUNE_AFTER_DAYS = 60;
/** At most this many posting pages are read per company per run. */
const MAX_DETAILS = 60;

interface FetchOutcome {
  company: CompanyConfig;
  raw: RawJob[] | null;
  method: "direct" | "apify" | "none";
  directError?: string;
  error?: string;
  /** What reading each posting's page found, by job id. */
  details?: Map<string, { experience: Experience | null | undefined; postedAt?: string }>;
}

function message(e: unknown) {
  return e instanceof Error ? e.message : String(e);
}

/** Direct feed first; if it errors or comes back empty, the Apify actor; otherwise give up for today. */
async function fetchCompany(company: CompanyConfig): Promise<FetchOutcome> {
  let directError: string | undefined;
  if (company.platform !== "apify") {
    try {
      const raw = await fetchDirect(company);
      if (raw.length > 0) return { company, raw, method: "direct" };
      directError = "Direct feed returned no postings";
    } catch (e) {
      directError = message(e);
    }
  }
  if (company.apifyUrl && apifyConfigured()) {
    try {
      const raw = await fetchViaApify(company.apifyUrl);
      if (raw.length > 0) return { company, raw, method: "apify", directError };
      return { company, raw: null, method: "none", directError, error: "Apify returned no postings" };
    } catch (e) {
      return { company, raw: null, method: "none", directError, error: message(e) };
    }
  }
  return {
    company,
    raw: null,
    method: "none",
    directError,
    error: company.platform === "apify" || directError ? "Apify fallback is off (add APIFY_TOKEN)" : undefined,
  };
}

const jobId = (c: CompanyConfig, r: RawJob) => `${c.id}:${r.sourceId}`;

/**
 * Reads the full text of matching postings that are recent and whose experience we don't know yet,
 * one page at a time with a pause in between. A failed read leaves the posting for the next run.
 */
async function readDetails(o: FetchOutcome, snapshot: State, nowMs: number) {
  const result: NonNullable<FetchOutcome["details"]> = new Map();
  if (!o.raw) return result;
  const todo = o.raw.filter((r) => {
    if (!isCanada(r.location) || !classify(r.title)) return false;
    const existing = snapshot.jobs[jobId(o.company, r)];
    if (existing) {
      const unknown =
        existing.experience === undefined ||
        !existing.postedAt ||
        (existing.experience === null && existing.experienceParser !== EXPERIENCE_PARSER_VERSION);
      return unknown && isRecent(existing.postedAt ?? existing.firstSeenAt, nowMs);
    }
    return isRecent(r.postedAt, nowMs);
  });
  for (const r of todo.slice(0, MAX_DETAILS)) {
    try {
      const d = await fetchDescription(o.company, r);
      // An empty page means we couldn't read it, not that it states nothing: leave it for the next run.
      const experience = d.text.trim() ? parseExperience(d.text) : undefined;
      result.set(jobId(o.company, r), { experience, postedAt: d.postedAt });
    } catch {
      /* leave undefined; retried on the next run */
    }
    if (!r.description) await pause(250);
  }
  return result;
}

function merge(state: State, o: FetchOutcome, now: string): CompanyRun {
  const { company } = o;
  if (!o.raw) {
    return {
      companyId: company.id,
      status: "failed",
      method: "none",
      at: now,
      scanned: 0,
      matched: 0,
      added: 0,
      error: o.error,
      directError: o.directError,
    };
  }

  const nowMs = Date.parse(now);
  let matched = 0;
  let added = 0;
  let tooOld = 0;
  let tooSenior = 0;
  for (const r of o.raw) {
    if (!isCanada(r.location)) continue;
    const c = classify(r.title);
    if (!c) continue;
    matched++;
    const id = jobId(company, r);
    const existing = state.jobs[id];
    const { description: _description, ...fields } = r;
    const detail = o.details?.get(id);
    const exp = detail?.experience;
    fields.postedAt = r.postedAt ?? detail?.postedAt ?? existing?.postedAt;

    if (!existing && !isRecent(fields.postedAt, nowMs)) {
      tooOld++;
      continue;
    }

    const job: Job = existing
      ? Object.assign(existing, { ...fields, groups: c.groups, level: c.level, lastSeenAt: now, closedAt: undefined })
      : {
          ...fields,
          id,
          companyId: company.id,
          company: company.name,
          groups: c.groups,
          level: c.level,
          source: o.method === "apify" ? "apify" : "direct",
          status: "new",
          firstSeenAt: now,
          lastSeenAt: now,
        };
    if (exp !== undefined) {
      job.experience = exp;
      job.experienceParser = EXPERIENCE_PARSER_VERSION;
      job.excluded = exp && exp.years > MAX_YEARS ? "experience" : undefined;
    }
    if (job.excluded) tooSenior++;
    if (!existing) {
      state.jobs[id] = job;
      added++;
    }
  }

  for (const job of Object.values(state.jobs)) {
    if (job.companyId !== company.id) continue;
    const unseenFor = nowMs - Date.parse(job.lastSeenAt);
    if (!job.closedAt && unseenFor > CLOSE_AFTER_DAYS * DAY) job.closedAt = now;
    const keep = job.status === "saved" || job.status === "applied";
    if (job.closedAt && !keep && nowMs - Date.parse(job.closedAt) > PRUNE_AFTER_DAYS * DAY) delete state.jobs[job.id];
  }

  return {
    companyId: company.id,
    status: o.method === "apify" ? "fallback" : "ok",
    method: o.method,
    at: now,
    scanned: o.raw.length,
    matched,
    added,
    tooOld,
    tooSenior,
    directError: o.directError,
  };
}

/** The daily job: fetch every enabled company in parallel, read new postings, then merge in one write. */
export async function runAll(onlyCompanyId?: string) {
  const companies = onlyCompanyId ? ENABLED.filter((c) => c.id === onlyCompanyId) : ENABLED;
  const snapshot = await loadState();
  const startMs = Date.now();
  const outcomes = await Promise.all(
    companies.map(async (company) => {
      const o = await fetchCompany(company);
      o.details = await readDetails(o, snapshot, startMs);
      return o;
    }),
  );
  const now = new Date().toISOString();
  const runs: CompanyRun[] = [];
  await updateState((state) => {
    for (const o of outcomes) {
      const run = merge(state, o, now);
      state.runs[o.company.id] = run;
      runs.push(run);
    }
    state.lastRunAt = now;
  });
  return { at: now, runs };
}
