import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { isAuthed, SESSION_COOKIE } from "@/lib/auth";
import { runAll } from "@/lib/run";
import { isRecent } from "@/lib/rules";
import { loadState } from "@/lib/store";

export const maxDuration = 300;
export const dynamic = "force-dynamic";

/**
 * Called by Vercel Cron every morning (see vercel.json) with `Authorization: Bearer $CRON_SECRET`.
 * You can also open it while logged in (or with `?secret=$CRON_SECRET`) to trigger a check;
 * add `&company=rbc` to run one company, or `&summary=1` to see what's stored without running.
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const fromCron =
    Boolean(secret) &&
    (request.headers.get("authorization") === `Bearer ${secret}` ||
      request.nextUrl.searchParams.get("secret") === secret);
  const jar = await cookies();
  const fromUser = process.env.APP_PASSWORD ? await isAuthed(jar.get(SESSION_COOKIE)?.value) : false;
  if (!fromCron && !fromUser) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  if (request.nextUrl.searchParams.get("summary")) {
    const state = await loadState();
    const nowMs = Date.now();
    type Summary = { stored: number; inbox: number; overExperience: number; sample: string[] };
    const byCompany: Record<string, Summary> = {};
    for (const j of Object.values(state.jobs)) {
      const b = (byCompany[j.companyId] ??= { stored: 0, inbox: 0, overExperience: 0, sample: [] });
      b.stored++;
      const recent = isRecent(j.postedAt ?? j.firstSeenAt, nowMs);
      if (j.status === "new" && recent && !j.excluded) b.inbox++;
      if (j.status === "new" && recent && j.excluded) b.overExperience++;
      if (recent && b.sample.length < 8) {
        const exp = j.experience === undefined ? "unread" : j.experience === null ? "not stated" : j.experience.text;
        b.sample.push(`${j.title} | exp: ${exp}${j.excluded ? " (hidden)" : ""} | posted ${j.postedAt?.slice(0, 10) ?? "?"}`);
      }
    }
    return NextResponse.json({ lastRunAt: state.lastRunAt, runs: state.runs, byCompany });
  }

  const company = request.nextUrl.searchParams.get("company") ?? undefined;
  const result = await runAll(company);
  return NextResponse.json(result);
}
