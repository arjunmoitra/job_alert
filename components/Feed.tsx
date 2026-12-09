"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { checkNow, logout, setStatus } from "@/app/actions";
import { GROUP_LABELS } from "@/lib/match";
import { isRecent, MAX_AGE_DAYS, MAX_YEARS } from "@/lib/rules";
import type { CompanyRun, Experience, Job, JobStatus, RoleGroup } from "@/lib/types";
import { age, joinNames, longDate, whenChecked } from "./format";

interface CompanyLite {
  id: string;
  name: string;
  color: string;
  careersUrl: string;
  alertsUrl?: string;
}

interface Props {
  jobs: Job[];
  runs: Record<string, CompanyRun>;
  companies: CompanyLite[];
  lastRunAt?: string;
  now: string;
  apifyOn: boolean;
}

type Tab = "new" | "saved" | "applied" | "hidden";
const TABS: { id: Tab; label: string }[] = [
  { id: "new", label: "Inbox" },
  { id: "saved", label: "Saved" },
  { id: "applied", label: "Applied" },
  { id: "hidden", label: "Hidden" },
];
const DAY = 86_400_000;

/** When the company published it, or when we first saw it if the site doesn't say. */
const postedOrFound = (j: Job) => j.postedAt ?? j.firstSeenAt;

export default function Feed({ jobs, runs, companies, lastRunAt, now, apifyOn }: Props) {
  const router = useRouter();
  const [overrides, setOverrides] = useState<Record<string, JobStatus>>({});
  const [tab, setTab] = useState<Tab>("new");
  const [picked, setPicked] = useState<string[]>([]);
  const [groups, setGroups] = useState<RoleGroup[]>([]);
  const [query, setQuery] = useState("");
  const [includeSenior, setIncludeSenior] = useState(false);
  const [showOverExp, setShowOverExp] = useState(false);
  const [checking, startCheck] = useTransition();
  const [notice, setNotice] = useState<string | null>(null);

  const nowMs = Date.parse(now);
  const statusOf = (j: Job) => overrides[j.id] ?? j.status;
  const byId = useMemo(() => Object.fromEntries(companies.map((c) => [c.id, c])), [companies]);

  /** Inbox = untouched postings published in the last few days that don't ask for too much experience. */
  const freshNew = (j: Job) => statusOf(j) === "new" && isRecent(postedOrFound(j), nowMs);
  const inInbox = (j: Job) => freshNew(j) && j.excluded !== "experience";

  const counts = useMemo(() => {
    const c: Record<Tab, number> = { new: 0, saved: 0, applied: 0, hidden: 0 };
    for (const j of jobs) {
      const s = statusOf(j);
      if (s !== "new") c[s as Tab]++;
      else if (inInbox(j)) c.new++;
    }
    return c;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jobs, overrides]);

  const inboxByCompany = useMemo(() => {
    const m: Record<string, number> = {};
    for (const j of jobs) if (inInbox(j)) m[j.companyId] = (m[j.companyId] ?? 0) + 1;
    return m;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jobs, overrides]);

  const overExp = jobs.filter((j) => freshNew(j) && j.excluded === "experience").length;

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return jobs
      .filter((j) => (tab === "new" ? (showOverExp ? freshNew(j) : inInbox(j)) : statusOf(j) === tab))
      .filter((j) => picked.length === 0 || picked.includes(j.companyId))
      .filter((j) => groups.length === 0 || j.groups.some((g) => groups.includes(g)))
      .filter((j) => tab !== "new" || includeSenior || j.level !== "senior")
      .filter((j) => !q || `${j.title} ${j.company} ${j.location}`.toLowerCase().includes(q))
      .sort((a, b) => postedOrFound(b).localeCompare(postedOrFound(a)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jobs, overrides, tab, picked, groups, query, includeSenior, showOverExp]);

  const sections = useMemo(() => {
    const buckets: { title: string; jobs: Job[] }[] = [
      { title: "Posted today", jobs: [] },
      { title: "Posted yesterday", jobs: [] },
      { title: `Posted 2–${MAX_AGE_DAYS} days ago`, jobs: [] },
    ];
    for (const j of visible) {
      const ageMs = nowMs - Date.parse(postedOrFound(j));
      buckets[ageMs < DAY ? 0 : ageMs < 2 * DAY ? 1 : 2].jobs.push(j);
    }
    return tab === "new" ? buckets.filter((b) => b.jobs.length) : [{ title: "", jobs: visible }];
  }, [visible, tab, nowMs]);

  const failed = companies.filter((c) => runs[c.id]?.status === "failed");
  const newToday = jobs.filter((j) => inInbox(j) && nowMs - Date.parse(j.firstSeenAt) < DAY).length;
  const filtersOn = picked.length > 0 || groups.length > 0 || query !== "" || includeSenior;

  function move(job: Job, status: JobStatus) {
    const previous = statusOf(job);
    setOverrides((o) => ({ ...o, [job.id]: status }));
    setStatus(job.id, status).catch(() => {
      setOverrides((o) => ({ ...o, [job.id]: previous }));
      setNotice("That change didn't save. Check your connection and try again.");
    });
  }

  function runCheck() {
    setNotice(null);
    startCheck(async () => {
      try {
        const res = await checkNow();
        const added = res.runs.reduce((n, r) => n + r.added, 0);
        const bad = res.runs.filter((r) => r.status === "failed").length;
        setNotice(
          `Check finished. ${added === 0 ? "No new postings" : `${added} new posting${added === 1 ? "" : "s"}`}` +
            (bad ? `; ${bad} compan${bad === 1 ? "y" : "ies"} couldn't be checked.` : "."),
        );
        router.refresh();
      } catch {
        setNotice("The check didn't finish. Try again in a minute.");
      }
    });
  }

  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  return (
    <div className="mx-auto max-w-[1080px] px-5 pb-24 sm:px-8">
      {/* Masthead */}
      <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4 pt-10 pb-7">
        <div>
          <p className="text-[15px] font-semibold tracking-tight">
            Direct <span className="font-normal text-muted">jobs from the source</span>
          </p>
          <h1 className="mt-4 text-[30px] leading-[1.1] font-semibold tracking-[-0.02em] sm:text-[40px]">
            {longDate(now)}
          </h1>
          <p className="mt-2 text-[17px] text-muted">
            {lastRunAt ? (
              <>
                {newToday === 0 ? "Nothing new" : `${newToday} new posting${newToday === 1 ? "" : "s"}`} since
                yesterday. Last checked {whenChecked(lastRunAt, now)}.
              </>
            ) : (
              "No check has run yet."
            )}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={runCheck}
            disabled={checking}
            className="rounded-lg bg-ink px-4 py-2 text-[15px] font-medium text-white transition-opacity disabled:opacity-60"
          >
            {checking ? `Checking ${companies.length} companies…` : "Check now"}
          </button>
          <button onClick={() => logout()} className="px-2 py-2 text-[15px] text-muted hover:text-ink">
            Sign out
          </button>
        </div>
      </header>

      {notice && (
        <p role="status" className="mb-5 rounded-lg bg-paper px-4 py-3 text-[15px] ring-1 ring-rule">
          {notice}
        </p>
      )}

      {/* Sources: one chip per company, doubling as status light and filter */}
      <section aria-label="Companies" className="border-y border-rule py-4">
        <div className="flex flex-wrap gap-2">
          {companies.map((c) => {
            const run = runs[c.id];
            const on = picked.includes(c.id);
            return (
              <button
                key={c.id}
                onClick={() => setPicked((p) => toggle(p, c.id))}
                aria-pressed={on}
                title={describeRun(run, c.name, now)}
                className={`flex items-center gap-2 rounded-full py-1.5 pr-3.5 pl-3 text-[14px] transition-colors ${
                  on ? "bg-ink text-white" : "bg-paper text-ink ring-1 ring-rule hover:ring-faint"
                }`}
              >
                <StatusDot status={run?.status} />
                <span className="font-medium">{c.name}</span>
                <span className={on ? "text-white/70" : "text-faint"}>{inboxByCompany[c.id] ?? 0}</span>
              </button>
            );
          })}
          {picked.length > 0 && (
            <button onClick={() => setPicked([])} className="px-2 text-[14px] text-muted underline-offset-4 hover:underline">
              Show all
            </button>
          )}
        </div>
        <Legend />
        {failed.length > 0 && (
          <div className="mt-3 rounded-lg bg-stop-soft px-4 py-3 text-[14px] leading-relaxed">
            <p>
              {joinNames(failed.map((c) => c.name))} couldn&apos;t be checked {lastRunAt ? "this time" : ""}.{" "}
              {!apifyOn && "Add your Apify token in Vercel to turn on the fallback. "}
              Until then, check {failed.length === 1 ? "its site" : "their sites"} directly, or set up the
              site&apos;s own email alerts as a backup:
            </p>
            <p className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1">
              {failed.map((c) => (
                <a key={c.id} href={c.careersUrl} target="_blank" rel="noopener" className="font-medium underline underline-offset-4">
                  {c.name} careers
                </a>
              ))}
            </p>
          </div>
        )}
      </section>

      {/* Tabs and filters */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <nav className="-mx-1 flex gap-1 overflow-x-auto px-1" aria-label="Lists">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              aria-current={tab === t.id ? "page" : undefined}
              className={`rounded-lg px-3 py-1.5 text-[15px] whitespace-nowrap ${
                tab === t.id ? "bg-paper font-semibold ring-1 ring-rule" : "text-muted hover:text-ink"
              }`}
            >
              {t.label} <span className="ml-0.5 text-faint">{counts[t.id]}</span>
            </button>
          ))}
        </nav>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search titles, companies, cities"
          aria-label="Search postings"
          className="w-full rounded-lg bg-paper px-3.5 py-2 text-[15px] ring-1 ring-rule outline-none placeholder:text-faint focus:ring-go sm:w-72"
        />
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {(Object.keys(GROUP_LABELS) as RoleGroup[]).map((g) => {
          const on = groups.includes(g);
          return (
            <button
              key={g}
              onClick={() => setGroups((x) => toggle(x, g))}
              aria-pressed={on}
              className={`rounded-md px-2.5 py-1 text-[14px] ${
                on ? "bg-go-soft font-medium text-go ring-1 ring-go/30" : "text-muted ring-1 ring-rule hover:text-ink"
              }`}
            >
              {GROUP_LABELS[g]}
            </button>
          );
        })}
        {tab === "new" && (
          <label className="ml-1 flex cursor-pointer items-center gap-2 text-[14px] text-muted select-none">
            <input
              type="checkbox"
              checked={includeSenior}
              onChange={(e) => setIncludeSenior(e.target.checked)}
              className="size-4 accent-[var(--color-go)]"
            />
            Include senior titles
          </label>
        )}
      </div>

      {tab === "new" && lastRunAt && (
        <p className="mt-4 text-[14px] text-muted">
          Showing roles posted in the last {MAX_AGE_DAYS} days that ask for {MAX_YEARS} years of experience or less.
          {overExp > 0 && (
            <>
              {" "}
              {overExp} {overExp === 1 ? "role asks" : "roles ask"} for more.{" "}
              <button onClick={() => setShowOverExp((v) => !v)} className="font-medium text-ink underline underline-offset-4">
                {showOverExp ? "Hide them" : "Show them"}
              </button>
            </>
          )}
        </p>
      )}

      {/* The list */}
      <main className="mt-5">
        {!lastRunAt ? (
          <Empty
            title="No postings yet"
            body="The first automatic check runs tomorrow morning. Run one now to fill your inbox."
            action={!checking ? { label: "Check now", onClick: runCheck } : undefined}
          />
        ) : visible.length === 0 ? (
          filtersOn ? (
            <Empty
              title="Nothing matches these filters"
              body="Try a different company or role, or include senior titles."
              action={{
                label: "Clear filters",
                onClick: () => {
                  setPicked([]);
                  setGroups([]);
                  setQuery("");
                  setIncludeSenior(false);
                },
              }}
            />
          ) : (
            <Empty title={EMPTY[tab].title} body={EMPTY[tab].body} />
          )
        ) : (
          sections.map((s) => (
            <section key={s.title || "all"} className="mb-8">
              {s.title && <h2 className="mb-1 text-[15px] font-semibold text-muted">{s.title}</h2>}
              <ul className="divide-y divide-rule rounded-xl bg-paper ring-1 ring-rule">
                <li aria-hidden className="flex gap-4 py-2 pr-4 pl-6 text-[12px] font-medium text-faint sm:gap-6">
                  <span className="w-14 shrink-0 sm:w-16">Experience</span>
                  <span>Role</span>
                </li>
                {s.jobs.map((j) => (
                  <JobRow
                    key={j.id}
                    job={j}
                    color={byId[j.companyId]?.color ?? "#66707d"}
                    status={statusOf(j)}
                    now={now}
                    onMove={(st) => move(j, st)}
                  />
                ))}
              </ul>
            </section>
          ))
        )}
      </main>
    </div>
  );
}

const EMPTY: Record<Tab, { title: string; body: string }> = {
  new: { title: "You're all caught up", body: "New postings land here after each morning check." },
  saved: { title: "Nothing saved", body: "Save postings from your inbox to come back to them." },
  applied: { title: "No applications tracked", body: "Mark a posting as applied and it moves here." },
  hidden: { title: "Nothing hidden", body: "Postings you hide move here, in case you change your mind." },
};

function JobRow({
  job,
  color,
  status,
  now,
  onMove,
}: {
  job: Job;
  color: string;
  status: JobStatus;
  now: string;
  onMove: (s: JobStatus) => void;
}) {
  const fresh = Date.parse(now) - Date.parse(job.firstSeenAt) < DAY;
  return (
    <li className="relative flex flex-col gap-3 py-4 pr-4 pl-6 sm:flex-row sm:items-center sm:gap-6">
      <span aria-hidden className="absolute top-4 bottom-4 left-0 w-[3px] rounded-r" style={{ background: color }} />
      <div className="flex min-w-0 flex-1 gap-4 sm:gap-6">
        <ExperienceCell exp={job.experience} />
        <div className="min-w-0 flex-1">
          <p className="flex items-baseline gap-2">
            {fresh && status === "new" && (
              <span className="size-2 shrink-0 translate-y-[-1px] rounded-full bg-go" aria-label="New" />
            )}
            <a
              href={job.url}
              target="_blank"
              rel="noopener"
              className="text-[17px] leading-snug font-semibold hover:underline hover:underline-offset-4"
            >
              {job.title}
            </a>
            {job.level === "entry" && (
              <span className="shrink-0 rounded bg-go-soft px-1.5 py-0.5 text-[12px] font-medium text-go">Entry level</span>
            )}
          </p>
          <p className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-[14px] text-muted">
            <span className="font-medium" style={{ color }}>
              {job.company}
            </span>
            {job.location && <span className="max-w-[46ch] truncate">{job.location}</span>}
            <span>{job.postedAt ? `Posted ${age(job.postedAt, now)}` : `Found ${age(job.firstSeenAt, now)}`}</span>
            {job.source === "apify" && <span className="text-faint">via Apify</span>}
            {job.closedAt && <span className="text-stop">No longer listed</span>}
          </p>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        {status === "new" ? (
          <>
            <IconButton label="Save" onClick={() => onMove("saved")} icon="save" />
            <IconButton label="Mark as applied" onClick={() => onMove("applied")} icon="check" />
            <IconButton label="Hide" onClick={() => onMove("hidden")} icon="hide" />
          </>
        ) : (
          <>
            {status === "saved" && <IconButton label="Mark as applied" onClick={() => onMove("applied")} icon="check" />}
            <button onClick={() => onMove("new")} className="rounded-md px-2.5 py-1.5 text-[14px] text-muted hover:bg-mist hover:text-ink">
              Move to inbox
            </button>
          </>
        )}
        <a
          href={job.url}
          target="_blank"
          rel="noopener"
          className="ml-auto rounded-lg px-3.5 py-1.5 text-[14px] font-medium whitespace-nowrap text-go ring-1 ring-go/35 transition-colors hover:bg-go hover:text-white sm:ml-2"
        >
          Apply on site
        </a>
      </div>
    </li>
  );
}

const fmtYears = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

/** Years the posting asks for: the average of a range, with the range as written underneath. */
function ExperienceCell({ exp }: { exp?: Experience | null }) {
  if (exp === undefined) {
    return (
      <div className="w-14 shrink-0 pt-0.5 sm:w-16" title="The posting hasn't been read yet">
        <p className="text-[17px] leading-snug font-semibold text-faint">—</p>
      </div>
    );
  }
  if (exp === null) {
    return (
      <div className="w-14 shrink-0 pt-0.5 sm:w-16" title="The posting doesn't state years of experience">
        <p className="text-[17px] leading-snug font-semibold text-faint">—</p>
        <p className="mt-1 text-[12px] text-faint">Not stated</p>
      </div>
    );
  }
  const over = exp.years > MAX_YEARS;
  return (
    <div className="w-14 shrink-0 pt-0.5 sm:w-16" title={`Posting says “${exp.text}”`}>
      <p className={`text-[17px] leading-snug font-semibold tabular-nums ${over ? "text-stop" : ""}`}>
        {fmtYears(exp.years)} <span className="text-[13px] font-medium text-muted">yrs</span>
      </p>
      <p className="mt-1 text-[12px] text-faint tabular-nums">
        {exp.max !== null ? `${fmtYears(exp.min)}–${fmtYears(exp.max)} listed` : `${fmtYears(exp.min)}+ listed`}
      </p>
    </div>
  );
}

function IconButton({ label, onClick, icon }: { label: string; onClick: () => void; icon: "save" | "check" | "hide" }) {
  const paths = {
    save: <path d="M6 3.5h8a1 1 0 0 1 1 1V17l-5-3.2L5 17V4.5a1 1 0 0 1 1-1Z" />,
    check: <path d="m4.5 10.5 3.5 3.5 7.5-8" />,
    hide: <path d="M5 5l10 10M15 5 5 15" />,
  };
  return (
    <button
      onClick={onClick}
      title={label}
      aria-label={label}
      className="grid size-9 place-items-center rounded-md text-muted hover:bg-mist hover:text-ink"
    >
      <svg viewBox="0 0 20 20" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        {paths[icon]}
      </svg>
    </button>
  );
}

function StatusDot({ status }: { status?: CompanyRun["status"] }) {
  const color =
    status === "ok" ? "bg-go" : status === "fallback" ? "bg-warn" : status === "failed" ? "bg-stop" : "bg-faint";
  return <span aria-hidden className={`size-2 rounded-full ${color}`} />;
}

function Legend() {
  return (
    <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-muted">
      <span className="flex items-center gap-1.5">
        <StatusDot status="ok" /> Checked on the company&apos;s site
      </span>
      <span className="flex items-center gap-1.5">
        <StatusDot status="fallback" /> Checked through Apify
      </span>
      <span className="flex items-center gap-1.5">
        <StatusDot status="failed" /> Couldn&apos;t check
      </span>
    </p>
  );
}

function Empty({ title, body, action }: { title: string; body: string; action?: { label: string; onClick: () => void } }) {
  return (
    <div className="rounded-xl bg-paper px-6 py-14 text-center ring-1 ring-rule">
      <p className="text-[19px] font-semibold">{title}</p>
      <p className="mx-auto mt-1.5 max-w-md text-muted">{body}</p>
      {action && (
        <button onClick={action.onClick} className="mt-5 rounded-lg bg-ink px-4 py-2 text-[15px] font-medium text-white">
          {action.label}
        </button>
      )}
    </div>
  );
}

function describeRun(run: CompanyRun | undefined, name: string, now: string) {
  if (!run) return `${name} hasn't been checked yet.`;
  const when = whenChecked(run.at, now);
  const hidden = run.tooSenior ? `, ${run.tooSenior} hidden for experience` : "";
  if (run.status === "ok") return `Checked on ${name}'s site ${when}: ${run.matched} matching roles, ${run.added} new${hidden}.`;
  if (run.status === "fallback")
    return `Checked through Apify ${when} (${run.directError ?? "direct feed unavailable"}): ${run.matched} matching roles, ${run.added} new${hidden}.`;
  return `Couldn't check ${name} ${when}. ${run.error ?? run.directError ?? ""}`.trim();
}
