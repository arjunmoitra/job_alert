"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { checkNow, logout, setStatus } from "@/app/actions";
import { GROUP_LABELS } from "@/lib/match";
import { isRecent, MAX_AGE_DAYS, MAX_YEARS } from "@/lib/rules";
import type { CompanyRun, Experience, Job, JobStatus, RoleGroup } from "@/lib/types";
import { age, joinNames, longDate, whenChecked } from "./format";
import ThemeToggle from "./ThemeToggle";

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
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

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
  const [firstPaint, setFirstPaint] = useState(true);

  useEffect(() => {
    const t = setTimeout(() => setFirstPaint(false), 1200);
    return () => clearTimeout(t);
  }, []);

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
      { title: "Today", jobs: [] },
      { title: "Yesterday", jobs: [] },
      { title: `2–${MAX_AGE_DAYS} days ago`, jobs: [] },
    ];
    for (const j of visible) {
      const ageMs = nowMs - Date.parse(postedOrFound(j));
      buckets[ageMs < DAY ? 0 : ageMs < 2 * DAY ? 1 : 2].jobs.push(j);
    }
    return tab === "new" ? buckets.filter((b) => b.jobs.length) : [{ title: "", jobs: visible }];
  }, [visible, tab, nowMs]);

  const failed = companies.filter((c) => runs[c.id]?.status === "failed");
  const viaApify = companies.filter((c) => runs[c.id]?.status === "fallback");
  const direct = companies.filter((c) => runs[c.id]?.status === "ok");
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
          `Check finished. ${added === 0 ? "No new postings" : plural(added, "new posting")}` +
            (bad ? `; ${plural(bad, "company", "companies")} couldn't be checked.` : "."),
        );
        router.refresh();
      } catch {
        setNotice("The check didn't finish. Try again in a minute.");
      }
    });
  }

  function clearFilters() {
    setPicked([]);
    setGroups([]);
    setQuery("");
    setIncludeSenior(false);
  }

  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  const sitesLine =
    direct.length === companies.length
      ? `All ${companies.length} career sites read directly.`
      : [
          direct.length && `${direct.length} read directly`,
          viaApify.length && `${viaApify.length} through Apify`,
          failed.length && `${failed.length} couldn't be reached`,
        ]
          .filter(Boolean)
          .join(", ") + ".";

  return (
    <div className="mx-auto max-w-[1040px] px-5 pb-20 sm:px-8">
      {/* Top bar */}
      <div className="flex items-center justify-between pt-6">
        <p className="flex items-center gap-2.5 text-[16px] font-semibold tracking-tight">
          <Mark />
          Direct
        </p>
        <div className="flex items-center gap-1">
          <button
            onClick={runCheck}
            disabled={checking}
            className="flex items-center gap-2 rounded-xl bg-ink px-4 py-2 text-[14px] font-medium text-on-ink transition-colors hover:bg-ink/90 disabled:opacity-70"
          >
            <svg viewBox="0 0 20 20" className={`size-4 ${checking ? "animate-spin" : ""}`} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
              <path d="M16.5 10a6.5 6.5 0 1 1-1.9-4.6M16.5 3.5v3h-3" />
            </svg>
            {checking ? `Checking ${companies.length} sites…` : "Check now"}
          </button>
          <ThemeToggle />
          <button onClick={() => logout()} className="rounded-xl px-3 py-2 text-[14px] text-slate transition-colors hover:bg-paper hover:text-ink">
            Sign out
          </button>
        </div>
      </div>

      {/* Masthead */}
      <header className="pt-12 pb-9 sm:pt-16">
        <h1 className="condensed text-[44px] leading-[0.95] font-[540] tracking-[-0.01em] text-balance sm:text-[68px]">{longDate(now)}</h1>
        <p className="mt-4 max-w-[60ch] text-[19px] leading-snug text-slate sm:text-[21px]">
          {!lastRunAt ? (
            "Nothing checked yet."
          ) : (
            <>
              <span className="font-medium text-ink">
                {counts.new === 0 ? "Nothing waiting" : `${plural(counts.new, "role")} worth a look`}
              </span>
              {newToday > 0 ? (
                <>
                  , <span className="text-sun-ink">{newToday} new since yesterday</span>.
                </>
              ) : (
                "."
              )}
            </>
          )}
        </p>
        {lastRunAt && (
          <p className="mt-2 text-[14px] text-slate">
            Last checked {whenChecked(lastRunAt, now)}. {sitesLine}
          </p>
        )}
      </header>

      {notice && (
        <p role="status" className="mb-6 rounded-xl bg-paper px-4 py-3 text-[15px] ring-1 ring-line">
          {notice}
        </p>
      )}

      {/* Companies: filter, count, and source health in one control */}
      <section aria-label="Filter by company">
        <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 sm:mx-0 sm:grid sm:grid-cols-4 sm:overflow-visible sm:px-0 sm:pb-0">
          {companies.map((c) => {
            const run = runs[c.id];
            const on = picked.includes(c.id);
            const n = inboxByCompany[c.id] ?? 0;
            return (
              <button
                key={c.id}
                onClick={() => setPicked((p) => toggle(p, c.id))}
                aria-pressed={on}
                title={describeRun(run, c.name, now)}
                className={`flex shrink-0 items-center gap-2.5 rounded-xl py-2 pr-3.5 pl-2 text-left text-[14px] transition-colors ${
                  on ? "bg-ink text-on-ink" : "bg-paper text-ink ring-1 ring-line hover:ring-faint"
                }`}
              >
                <Monogram name={c.name} color={c.color} />
                <span className="truncate font-medium">{c.name}</span>
                <span className={`ml-auto pl-1 tabular-nums ${on ? "text-on-ink/70" : n ? "text-ink" : "text-faint"}`}>{n}</span>
                {run?.status && run.status !== "ok" && (
                  <span
                    aria-label={run.status === "fallback" ? "Read through Apify" : "Couldn't be checked"}
                    className={`size-1.5 rounded-full ${run.status === "fallback" ? "bg-sun" : "bg-over"}`}
                  />
                )}
              </button>
            );
          })}
          {picked.length > 0 && (
            <button onClick={() => setPicked([])} className="shrink-0 px-2 text-[14px] text-slate underline-offset-4 hover:text-ink hover:underline sm:hidden">
              Show all
            </button>
          )}
        </div>
        {picked.length > 0 && (
          <button onClick={() => setPicked([])} className="mt-2 hidden px-1 text-[13px] text-slate underline-offset-4 hover:text-ink hover:underline sm:block">
            Show all companies
          </button>
        )}

        {failed.length > 0 && (
          <div className="mt-3 rounded-xl bg-over-soft px-4 py-3 text-[14px] leading-relaxed">
            <p>
              {joinNames(failed.map((c) => c.name))} couldn&apos;t be checked{lastRunAt ? " this time" : ""}.{" "}
              {!apifyOn && "Add your Apify token in Vercel to turn on the fallback. "}
              Until then, check {failed.length === 1 ? "its site" : "their sites"} directly:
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

      {/* Lists, search and role filters */}
      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <nav className="flex rounded-xl bg-paper p-1 ring-1 ring-line" aria-label="Lists">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              aria-current={tab === t.id ? "page" : undefined}
              className={`rounded-lg px-3 py-1.5 text-[14px] whitespace-nowrap transition-colors sm:px-3.5 ${
                tab === t.id ? "bg-dawn font-semibold text-ink" : "text-slate hover:text-ink"
              }`}
            >
              {t.label}
              <span className={`ml-1.5 tabular-nums ${tab === t.id ? "text-slate" : "text-faint"}`}>{counts[t.id]}</span>
            </button>
          ))}
        </nav>
        <label className="relative w-full sm:w-72">
          <span className="sr-only">Search postings</span>
          <svg viewBox="0 0 20 20" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-faint" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
            <circle cx="9" cy="9" r="5.5" />
            <path d="m13.2 13.2 3.3 3.3" />
          </svg>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search titles, companies, cities"
            className="w-full rounded-xl bg-paper py-2.5 pr-3 pl-9 text-[14px] ring-1 ring-line outline-none placeholder:text-faint focus:ring-2 focus:ring-ink focus-visible:outline-none"
          />
        </label>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {(Object.keys(GROUP_LABELS) as RoleGroup[]).map((g) => {
          const on = groups.includes(g);
          return (
            <button
              key={g}
              onClick={() => setGroups((x) => toggle(x, g))}
              aria-pressed={on}
              className={`rounded-full px-3 py-1 text-[13px] transition-colors ${
                on ? "bg-ink text-on-ink" : "text-slate ring-1 ring-line hover:text-ink hover:ring-faint"
              }`}
            >
              {GROUP_LABELS[g]}
            </button>
          );
        })}
        {tab === "new" && (
          <label className="ml-1 flex cursor-pointer items-center gap-2 text-[13px] text-slate select-none">
            <input
              type="checkbox"
              checked={includeSenior}
              onChange={(e) => setIncludeSenior(e.target.checked)}
              className="size-4 rounded accent-[var(--color-ink)]"
            />
            Include senior titles
          </label>
        )}
      </div>

      {tab === "new" && lastRunAt && (
        <p className="mt-5 text-[14px] leading-relaxed text-slate">
          Roles posted in the last {MAX_AGE_DAYS} days that ask for {MAX_YEARS} years of experience or less.
          {overExp > 0 && (
            <>
              {" "}
              {overExp} more ask for longer.{" "}
              <button onClick={() => setShowOverExp((v) => !v)} className="font-medium text-ink underline decoration-line underline-offset-4 hover:decoration-ink">
                {showOverExp ? "Hide them" : "Show them"}
              </button>
            </>
          )}
        </p>
      )}

      {/* The list */}
      <main className="mt-6">
        {!lastRunAt ? (
          <Empty
            title="No postings yet"
            body="The first automatic check runs tomorrow morning. Run one now to fill your inbox."
            action={!checking ? { label: "Check now", onClick: runCheck } : undefined}
          />
        ) : visible.length === 0 ? (
          filtersOn ? (
            <Empty title="Nothing matches these filters" body="Try another company or role, or include senior titles." action={{ label: "Clear filters", onClick: clearFilters }} />
          ) : (
            <Empty title={EMPTY[tab].title} body={EMPTY[tab].body} />
          )
        ) : (
          sections.map((s, si) => (
            <section key={s.title || "all"} className="mb-10">
              {s.title && (
                <div className="mb-3 flex items-baseline gap-2 px-1">
                  <h2 className="text-[16px] font-semibold">{s.title}</h2>
                  <span className="text-[14px] text-slate tabular-nums">{plural(s.jobs.length, "role")}</span>
                </div>
              )}
              <ul className="overflow-hidden rounded-2xl bg-paper ring-1 ring-line">
                <li aria-hidden className={`hidden grid-cols-[76px_1fr] gap-x-5 border-b border-line px-5 py-2.5 text-[12px] text-slate ${si === 0 ? "sm:grid" : ""}`}>
                  <span>Experience</span>
                  <span>Role</span>
                </li>
                {s.jobs.map((j, i) => (
                  <JobRow
                    key={j.id}
                    job={j}
                    color={byId[j.companyId]?.color ?? "#5e6b7a"}
                    status={statusOf(j)}
                    now={now}
                    onMove={(st) => move(j, st)}
                    settle={firstPaint && si === 0 ? i : undefined}
                  />
                ))}
              </ul>
            </section>
          ))
        )}
      </main>

      <footer className="mt-4 border-t border-line pt-6 text-[13px] leading-relaxed text-slate">
        Direct reads {companies.length} company career sites every morning at about 7 AM Toronto time. Postings come
        straight from each employer, before they reach the big job boards.
      </footer>
    </div>
  );
}

const EMPTY: Record<Tab, { title: string; body: string }> = {
  new: { title: "You're all caught up", body: "New postings land here after each morning check." },
  saved: { title: "Nothing saved yet", body: "Save a posting from your inbox to come back to it later." },
  applied: { title: "No applications tracked", body: "Mark a posting as applied and it moves here." },
  hidden: { title: "Nothing hidden", body: "Postings you hide move here, in case you change your mind." },
};

function JobRow({
  job,
  color,
  status,
  now,
  onMove,
  settle,
}: {
  job: Job;
  color: string;
  status: JobStatus;
  now: string;
  onMove: (s: JobStatus) => void;
  settle?: number;
}) {
  const fresh = Date.parse(now) - Date.parse(job.firstSeenAt) < DAY;
  return (
    <li
      className={`group grid grid-cols-[60px_1fr] gap-x-4 gap-y-3 border-b border-line px-4 py-5 transition-colors last:border-b-0 hover:bg-hover sm:grid-cols-[76px_1fr_auto] sm:items-center sm:gap-x-5 sm:px-5 ${
        settle !== undefined ? "settle" : ""
      }`}
      style={settle !== undefined ? { animationDelay: `${settle * 45}ms` } : undefined}
    >
      <YearsCell exp={job.experience} />

      <div className="min-w-0">
        <p className="text-[17px] leading-snug font-semibold tracking-[-0.005em]">
          {fresh && status === "new" && (
            <span className="mr-2 inline-block size-2 -translate-y-[2px] rounded-full bg-sun" aria-label="New since yesterday" title="New since yesterday" />
          )}
          <a href={job.url} target="_blank" rel="noopener" className="decoration-line underline-offset-4 hover:underline">
            {job.title}
          </a>
          {job.level === "entry" && (
            <span className="ml-2 inline-block -translate-y-[1px] rounded-md bg-fit-soft px-1.5 py-0.5 align-middle text-[12px] leading-none font-medium text-fit">
              Entry level
            </span>
          )}
        </p>
        <p className="mt-2 flex flex-wrap items-center gap-x-3.5 gap-y-1 text-[14px] text-slate">
          <span className="flex items-center gap-1.5 font-medium text-ink">
            <Monogram name={job.company} color={color} small />
            {job.company}
          </span>
          {job.location && <span className="max-w-[40ch] truncate">{job.location}</span>}
          <span>{job.postedAt ? `Posted ${age(job.postedAt, now)}` : `Found ${age(job.firstSeenAt, now)}`}</span>
          {job.source === "apify" && <span className="text-faint">via Apify</span>}
          {job.closedAt && <span className="text-over">No longer listed</span>}
        </p>
      </div>

      <div className="col-start-2 flex items-center gap-1 sm:col-start-auto">
        {status === "new" ? (
          <>
            <IconButton label="Save" onClick={() => onMove("saved")} icon="save" />
            <IconButton label="Mark as applied" onClick={() => onMove("applied")} icon="check" />
            <IconButton label="Hide" onClick={() => onMove("hidden")} icon="hide" />
          </>
        ) : (
          <>
            {status === "saved" && <IconButton label="Mark as applied" onClick={() => onMove("applied")} icon="check" />}
            <button onClick={() => onMove("new")} className="rounded-lg px-2.5 py-2 text-[14px] text-slate transition-colors hover:bg-dawn hover:text-ink">
              Move to inbox
            </button>
          </>
        )}
        <a
          href={job.url}
          target="_blank"
          rel="noopener"
          className="ml-auto rounded-xl px-3.5 py-2 text-[14px] font-medium whitespace-nowrap text-ink ring-1 ring-line transition-colors hover:bg-ink hover:text-on-ink hover:ring-ink sm:ml-2"
        >
          Apply on site
        </a>
      </div>
    </li>
  );
}

const fmtYears = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

/** Years the posting asks for: the average of a range, with the range as written underneath. */
function YearsCell({ exp }: { exp?: Experience | null }) {
  if (exp === undefined || exp === null) {
    const unread = exp === undefined;
    return (
      <div title={unread ? "The posting hasn't been read yet" : "The posting doesn't state years of experience"}>
        <p className="condensed text-[34px] leading-none font-[600] text-faint/70">–</p>
        <p className="mt-1.5 text-[12px] leading-tight text-slate">{unread ? "Not read yet" : "Not stated"}</p>
      </div>
    );
  }
  const over = exp.years > MAX_YEARS;
  return (
    <div title={`Posting says “${exp.text}”`}>
      <p className={`condensed flex items-baseline gap-1 leading-none ${over ? "text-over" : "text-ink"}`}>
        <span className="text-[34px] font-[640]">{fmtYears(exp.years)}</span>
        <span className="text-[14px] font-medium text-slate" style={{ fontStretch: "100%" }}>
          yrs
        </span>
      </p>
      <p className="mt-1.5 text-[12px] leading-tight text-slate tabular-nums">
        {exp.max !== null ? `${fmtYears(exp.min)}–${fmtYears(exp.max)} listed` : `${fmtYears(exp.min)}+ listed`}
      </p>
    </div>
  );
}

function Monogram({ name, color, small }: { name: string; color: string; small?: boolean }) {
  return (
    <span
      aria-hidden
      className={`grid shrink-0 place-items-center font-semibold text-white dark:ring-1 dark:ring-white/15 ${small ? "size-4 rounded-[5px] text-[10px]" : "size-6 rounded-lg text-[12px]"}`}
      style={{ background: color }}
    >
      {name.charAt(0)}
    </span>
  );
}

function Mark() {
  return (
    <svg viewBox="0 0 32 32" className="size-7" aria-hidden>
      <rect width="32" height="32" rx="9" className="fill-ink" />
      <path d="M10 9h5.5a7 7 0 0 1 0 14H10z" fill="none" className="stroke-paper" strokeWidth="2.8" />
      <circle cx="23" cy="10" r="2.8" fill="#f0a92e" />
    </svg>
  );
}

function IconButton({ label, onClick, icon }: { label: string; onClick: () => void; icon: "save" | "check" | "hide" }) {
  const paths = {
    save: <path d="M6 3.5h8a1 1 0 0 1 1 1V17l-5-3.2L5 17V4.5a1 1 0 0 1 1-1Z" />,
    check: <path d="m4.5 10.5 3.5 3.5 7.5-8" />,
    hide: <path d="M5.5 5.5l9 9M14.5 5.5l-9 9" />,
  };
  return (
    <button
      onClick={onClick}
      title={label}
      aria-label={label}
      className="grid size-9 place-items-center rounded-lg text-slate transition-colors hover:bg-dawn hover:text-ink"
    >
      <svg viewBox="0 0 20 20" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        {paths[icon]}
      </svg>
    </button>
  );
}

function Empty({ title, body, action }: { title: string; body: string; action?: { label: string; onClick: () => void } }) {
  return (
    <div className="rounded-2xl bg-paper px-6 py-16 text-center ring-1 ring-line">
      <p className="text-[20px] font-semibold">{title}</p>
      <p className="mx-auto mt-1.5 max-w-md text-slate">{body}</p>
      {action && (
        <button onClick={action.onClick} className="mt-6 rounded-xl bg-ink px-4 py-2 text-[14px] font-medium text-on-ink hover:bg-ink/90">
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
  if (run.status === "ok") return `Read directly from ${name}'s site ${when}: ${run.matched} matching roles, ${run.added} new${hidden}.`;
  if (run.status === "fallback")
    return `Read through Apify ${when} (${run.directError ?? "direct feed unavailable"}): ${run.matched} matching roles, ${run.added} new${hidden}.`;
  return `Couldn't check ${name} ${when}. ${run.error ?? run.directError ?? ""}`.trim();
}
