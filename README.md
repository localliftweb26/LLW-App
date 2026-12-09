# LLW App

Local Lift Web's business app: local lead finder, website checker, outreach, calendar, clients, team and payouts.

- **Live app:** https://app.localliftwebmarketing.com (served by GitHub Pages from `docs/`)
- **Database, logins, live updates:** Supabase project `llw-app`
- **Website checker:** Supabase Edge Function `check-sites` (runs every 30 seconds until every local business is checked)
- **Team accounts:** Supabase Edge Function `team`

`src/` holds the screen sources (`proto/`), the live data layer (`live.js`) and `build.py`, which builds `docs/`.
`src/data/` holds the scripts that pulled St. Tammany businesses from Overture Maps (free, CDLA Permissive 2.0) and filtered out chains and franchises.

The publishable Supabase key in the app is meant to be public; every table is protected by row-level security and sign-in.
