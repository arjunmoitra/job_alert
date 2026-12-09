import Feed from "@/components/Feed";
import { ENABLED } from "@/lib/companies";
import { loadState } from "@/lib/store";

export const dynamic = "force-dynamic";
// "Check now" runs every fetcher from this page's server action, so give it room.
export const maxDuration = 300;

export default async function Page() {
  const state = await loadState();
  const jobs = Object.values(state.jobs).filter(
    (j) => !j.closedAt || j.status === "saved" || j.status === "applied",
  );
  const companies = ENABLED.map(({ id, name, color, careersUrl, alertsUrl }) => ({
    id,
    name,
    color,
    careersUrl,
    alertsUrl,
  }));
  return (
    <Feed
      jobs={jobs}
      runs={state.runs}
      companies={companies}
      lastRunAt={state.lastRunAt}
      now={new Date().toISOString()}
      apifyOn={Boolean(process.env.APIFY_TOKEN)}
    />
  );
}
