# Saff

**Find your next Jamaat.**

Saff is a Tamil-first directory and prayer-time PWA for 15 Coimbatore masjids. The warm paper and dark themes, all six original theme tokens, and locally bundled Noto Sans Tamil, Inter and Amiri fonts are retained.

The public product name is **Saff** and the website remains [saffready.vercel.app](https://saffready.vercel.app). The Vercel project remains `saffready`; this rebrand does not change hosting or deployment configuration. The existing gold mihrab and worshipper icon artwork is retained with Saff accessibility text. The web PWA has no separate native splash-screen artwork.

## Local development

Use Node.js **24.23.0** and npm **11.21.3**. `.nvmrc` and `package.json` declare this toolchain; the dependency versions are pinned and `package-lock.json` is the install source of truth. On a machine using nvm, run `nvm install` and `nvm use` from this directory.

```sh
npm ci
npm run dev
```

Run `npm run typecheck`, `npm run lint`, `npm test`, and `npm run build` before deployment. GitHub Actions runs these checks on pushes and pull requests. Production deploys must use the Node 24 LTS line; update `.nvmrc`, `engines`, CI, and the hosting runtime together when changing the supported patch or major version.

The spreadsheet schema test and workbook generator require Python 3.13 with `openpyxl==3.1.5`; install it with `python -m pip install -r requirements-ci.txt` before running the full Vitest suite locally. CI installs this pinned test-only dependency separately from the Node app dependencies.

## Timetable source and phone editing

The live Apps Script feed is the timetable source of truth; the bundled `data/masjids.json` snapshot is the build/startup/offline fallback. Before its first sync, that file is a legacy array combined with metadata and additions in `src/lib/data.ts`. After sync, it stores the complete publisher envelope, including publisher version and `publishedAt`, and the loader uses its `masjids` unchanged. For live edits without a Saff deployment, configure a private Google spreadsheet and its read-only Apps Script publisher using [`google-sheets/SETUP.md`](google-sheets/SETUP.md) and [`google-sheets/Code.gs`](google-sheets/Code.gs).

Add the Apps Script deployment URL to the hosting environment as `SHEETS_JSON_URL`. The browser calls Saff's same-origin `/api/timetable` route; no edit credentials or spreadsheet link is sent to the browser. The API reads a complete valid dataset, and the client retains the most recent successful response for offline use. The browser requests refresh on load, every minute, on reconnection, and when foregrounded; the server caches the publisher response for five minutes. If the published sheet is incomplete or malformed, Apps Script returns its last valid snapshot; if the source is unavailable, Saff marks cached data stale.

The sheet is private. Deploy Apps Script as **execute as me** and permit access to **anyone** only for the read-only web app output. The public `doGet` returns timetable data; authenticated admin writes use the separate token-gated `doPost`. A one-minute timing edit is published by the Apps Script edit trigger and does not require a Vercel deployment.

To refresh the bundled fallback from the existing Apps Script `/exec` URL, set `SHEETS_JSON_URL` in your local environment and run `npm run sync:timetable`. The command validates the entire response with Saff's timetable validator, rejects stale feeds, and writes via a same-directory temporary file and atomic rename. It refuses to replace a newer numeric publisher version. A network, JSON, validation, stale-feed, or write failure leaves the current fallback untouched. Review the resulting `data/masjids.json` diff as ordinary source data; synchronization never commits, pushes, or deploys.

## Environment configuration

- `SHEETS_JSON_URL`: optional for snapshot-only public operation; required for live timetable publishing and all admin Sheets operations. Set to the Apps Script `/exec` URL on the server only.
- `SHEETS_ADMIN_TOKEN`: required for admin Sheet reads/writes; must match the Apps Script `ADMIN_API_TOKEN` Script Property. Server-side secret.
- `ADMIN_PASSWORD`: required to sign in at `/admin`. Server-side secret.
- `ADMIN_SESSION_SECRET`: required for signed admin sessions; at least 32 characters. Server-side secret.
- `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`: required for admin authentication in production. Provision a shared Upstash Redis database; the app uses it for atomic login throttling and session revocation. Requests fail closed with 503 if the shared store is missing or unavailable. Never expose either value to the browser.
- `SHEETS_SYNC_TIMEOUT_MS`: optional timeout for the build-time and manual snapshot sync, integer from 1 to 120000; defaults to 10000.
- `COIMBATORE_LATITUDE` and `COIMBATORE_LONGITUDE`: optional fixed weather service-area coordinates; default to 10.9940, 76.9660. No browser location permission is used for weather.
- `NEXT_PUBLIC_WHATSAPP`: optional public report-a-change number, digits with country code.
- `NEXT_PUBLIC_QURAN_APP_URL`: optional public Qur'an app destination; defaults to the URL in `src/constants/app.ts`.

The complete variable list and safe local placeholders are in [`.env.example`](.env.example). Never put passwords, session secrets, or the Sheets admin token in a `NEXT_PUBLIC_*` variable. `NEXT_PUBLIC_*` values are included in client-side code.

The Phase 0 ESLint setup reports existing `any`/unused-variable findings and current React Hooks/compiler recommendations as warnings so the baseline is visible without mixing behavioral cleanup into this phase. Next.js and Hooks correctness rules remain enabled; reduce the warning baseline as those findings are addressed.

### API contracts

| Endpoint | Contract and behavior |
|---|---|
| `GET /api/timetable` | Same-origin public JSON feed. Returns the validated timetable publisher envelope with `masjids`, `publishedAt`, and `sourceStale`; falls back to the bundled snapshot and marks it stale when the live publisher is unavailable. Responses use `Cache-Control: no-store`. |
| `GET /api/weather` | Same-origin proxy to Open-Meteo for fixed service-area current weather and daily sunrise/sunset. Returns source metadata and `fetchedAt`; failures return 503. The endpoint and upstream fetch revalidate every 300 seconds; response cache control is `s-maxage=300, stale-while-revalidate=600`. |
| `POST /api/admin/login` | Requires an exact same-origin `Origin` and accepts `{ "password": "…" }`; sets a rotated signed, HTTP-only admin cookie on success. Invalid credentials return 401, throttling returns 429 with `Retry-After`, and auth-store/configuration failure returns 503. |
| `GET /api/admin` | Requires a valid, unexpired, unrevoked admin cookie. Reads editor tables from Apps Script; returns 401 when unauthenticated, 503 when auth status is unavailable, and 502 on publisher errors. Response is `no-store`. |
| `POST /api/admin` | Requires exact same-origin `Origin` and a valid admin cookie. Accepts `{ action: "save", … }` or `{ action: "publish" }`; validates edits, rejects stale records, and reports save and publication verification separately. |
| `POST /api/admin/logout` | Requires exact same-origin `Origin`, revokes the current session in shared Redis, and clears the cookie. |

The Next.js process remains required: the current app uses route handlers, server-side timetable loading, and cookie-backed admin access. Deploy it as a server application on Vercel; do not enable Next.js static export.

### Admin security operations

Admin login permits five attempts per source address, refilling one attempt every 30 seconds using an atomic Redis token bucket. Vercel's `x-vercel-forwarded-for` address is preferred; configure trusted proxy headers if deploying elsewhere and ensure the edge proxy overwrites forwarded client IP headers. No local memory fallback is used. Signed sessions expire after 12 hours; successful re-login rotates the cookie and revokes the previous session, and logout revokes the current session. Cookie authentication is browser-only and all browser mutations require the exact request origin. A future Capacitor app should use a separate short-lived OAuth/OIDC authorization-code flow with PKCE and bearer tokens, with an explicit API audience and scopes; do not relax browser Origin checks or add a permissive Origin allowlist.

Publisher logs contain only event names, failure categories, elapsed time, masjid counts, cache age, and stale/fallback flags. They never include publisher URLs, response bodies, tokens, passwords, or session values. `/api/timetable` keeps its generic 503 response and reports fallback freshness via `sourceStale`.

### Timetable and weather refresh intervals

The browser requests timetable data on page load, every **60 seconds**, on reconnection, and when the page becomes visible (`CLIENT_REFRESH_MS` in `PreferencesProvider`). The server wraps the Apps Script request in `unstable_cache` with a **300-second** revalidation interval. The browser therefore polls once per minute, while new publisher data can remain behind the server cache for up to five minutes. The earlier statement that the browser itself refreshed every five minutes was inaccurate.

The weather UI requests `/api/weather` on page load, every **600 seconds**, on reconnection, and when visible. The server/upstream and downstream response cache intervals are **300 seconds**, with up to **600 seconds** of stale-while-revalidate at the response cache. On a fetch failure, the UI reuses its last successful weather value from local storage.

Weather and astronomical sunrise/sunset are requested from the Open-Meteo Forecast API through `/api/weather`. Open-Meteo is attributed in the footer. Weather failures stay quiet in the home info line.

The home page shows the oldest recorded noticeboard observation date across all masjids, separately from any API fetch time. Using the Distance tab or **Use my location** requests browser location only after that action. A successful result is reused in the current tab session for up to 20 minutes, held in memory and `sessionStorage`, then cleared; precise coordinates are not written to local storage or sent to the backend. Travel times are estimates based on straight-line distance with a 1.3 street-detour factor. Walking is estimated at 5 km/h, switching to a 15 km/h bicycle estimate when walking would exceed 20 minutes. Reachability includes a one-minute buffer.

Area labels come directly from the editable `Masjids.locality` field in Google Sheets and the admin panel. Use one spelling for a shared locality (for example, the Bilal Nagar/Bilal Estate area is grouped under **Bilal Nagar**) and keep street-level detail in `address`. See [the Sheets setup guide](google-sheets/SETUP.md#spreadsheet-locality-workflow) to migrate an existing private workbook.

## Preferences and PWA

Tamil is the default language. The `தமிழ் | EN` selector and theme/time-format preferences are stored locally. Six themes remain available. The app can be installed from Android Chrome or iOS Safari; the service worker keeps an offline shell and network-first navigation so it does not indefinitely pin old HTML.

The iOS standalone status-bar style is selected from the saved theme before hydration: light themes use `default`, and dark themes use `black-translucent`. iOS may not reread this metadata until the installed app is relaunched. Verify status-bar readability manually on a real iPhone or iPad after changing themes; this behavior has not been verified on a physical device.

## Deployment

Vercel hosts the Next.js server app. Select Node.js **24.x** in the Vercel project settings and configure the required server variables for the chosen features: `SHEETS_JSON_URL` for live timetable data; all of `SHEETS_JSON_URL`, `SHEETS_ADMIN_TOKEN`, `ADMIN_PASSWORD`, `ADMIN_SESSION_SECRET`, `UPSTASH_REDIS_REST_URL`, and `UPSTASH_REDIS_REST_TOKEN` for admin editing. Set optional weather and public link variables as needed. The build can run without secrets: the prebuild snapshot sync is skipped when `SHEETS_JSON_URL` is absent, and a failed sync leaves the checked-in fallback intact. Keep secrets in the hosting environment, never in `NEXT_PUBLIC_*`. Timetable changes made in the private Sheet do not require a code deployment.
