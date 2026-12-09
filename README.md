# Direct — jobs from the source

A personal job feed that checks company career sites every morning and shows new postings in one clean inbox,
before they get buried under thousands of applications on LinkedIn and Indeed.

## How it works

- **Every morning at ~7 AM ET** a Vercel Cron job calls `/api/cron`.
- **One fetcher per job-board platform** (`lib/sources/`) reads the same public feed the company's own careers page uses:
  - Phenom (RBC) — the site's `/widgets` search endpoint
  - Workday (Manulife, CIBC) — the `/wday/cxs/.../jobs` endpoint
  - SAP SuccessFactors (EY) — the search results page
  - Ashby (Wealthsimple) — the official public job board API
  - Oracle Recruiting Cloud (Definity) — the candidate site's REST endpoint
- **Apify fallback:** if a company's direct feed fails or comes back empty, that company is checked through the
  [`memo23/career-site-ats-jobs-api`](https://apify.com/memo23/career-site-ats-jobs-api) actor instead.
  KPMG and BNP Paribas use it as their only source.
- **Matching** (`lib/match.ts`): keeps Canadian postings whose titles match data science/ML, model validation/quant,
  data engineering/analytics or software engineering; drops internships and director-level roles; tags entry/mid/senior.
- **Freshness and experience rules** (`lib/rules.ts`): only postings published in the last 3 days reach the inbox.
  For each new one, the full posting is read (`lib/sources/details.ts`) and the years of experience it asks for are
  parsed (`lib/experience.ts`). A range counts as its average, so "2–4 years" (3) stays and "2–5 years" (3.5) is
  hidden; "3+ years" counts as 3. Anything above 3 is hidden from the inbox but can be shown with one click.
- **Storage:** one JSON document in a private Vercel Blob store (a local `.data/state.json` in development).
- **Feed:** Inbox / Saved / Applied / Hidden, filters by company and role, and a status light per company showing whether
  it was checked directly, through Apify, or couldn't be checked.

Requests are deliberately gentle: one pass per company per day, a normal browser user agent, and a pause between pages.
Sites that refuse automated requests are not worked around; they fall back to Apify or to the site's own email alerts.

## Environment variables

| Variable | Purpose |
| --- | --- |
| `APP_PASSWORD` | Password for the site (it's just for you). |
| `CRON_SECRET` | Vercel sends it with the daily cron call. |
| `APIFY_TOKEN` | Optional. Turns on the Apify fallback. |
| `BLOB_STORE_ID` | Set automatically when the Blob store is connected to the project. |

## Adding a company

Add an entry to `lib/companies.ts` with its platform and board details. If it runs on a platform that isn't
supported yet, add a fetcher in `lib/sources/` or set `platform: "apify"`.

## Local development

```bash
npm install
npm run dev   # data goes to .data/state.json; no password when APP_PASSWORD is unset
```

Open `http://localhost:3000/api/cron` to run a check locally.
