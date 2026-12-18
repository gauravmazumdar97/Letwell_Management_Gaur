# Letwell

Professional rental property management platform for fictional UK lettings.

**Active mode:** static Vite React frontend. All demo data is seeded from in-app files and persisted in browser `localStorage`. No MySQL, Express, or backend process is required for normal use.

**Optional legacy API:** `apps/api` (Express + Prisma/MySQL) remains in the repo for reference. Only use it if you set `VITE_USE_LIVE_API=true` and run the API separately.

## Requirements

- Node.js 20+
- npm 10+

## Quick start (static frontend)

```powershell
npm install
npm run dev:web
```

Open http://localhost:5173

Login, registration, forgot password, bookings, invoices (simulated checkout), maintenance, and admin moderation all run against the in-browser store.

### Seeded accounts

Shared password: `Password123!`

| Email | Roles | Status |
|---|---|---|
| `admin@letwell.test` | ADMIN | Approved |
| `manager.north@letwell.test` | MANAGER | Approved |
| `tenant.active@letwell.test` | TENANT | Approved |
| `dual@letwell.test` | TENANT + MANAGER | Approved |
| `manager.pending@letwell.test` | (none yet) | Pending manager application |
| `tenant.pending@letwell.test` | TENANT | Pending |
| `tenant.suspended@letwell.test` | TENANT | Suspended |

Use **Reset demo data** in the site footer to restore the seed and clear the current session.

### How storage works

- Seed: `apps/web/src/data/seed-data.ts`
- Runtime store: `apps/web/src/data/store.ts` (`localStorage` key `letwell_static_db_v1`)
- Local router: `apps/web/src/lib/local-api.ts` (same `/api/*` paths the UI already calls)
- Auth + tokens stay client-side (`local:{userId}`)

Checkout is simulated: paying an invoice creates a local session and settles after a short poll, so the UI still feels like a live payment flow.

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev:web` | Static web app on :5173 |
| `npm run typecheck -w @letwell/web` | Typecheck the frontend |
| `npm run build -w @letwell/web` | Production build of the frontend |
| `npm run preview -w @letwell/web` | Preview the production build |

Root `dev` / `dev:api` / `db:*` scripts still target the optional Express API workspace.

## Optional live API (not required)

Only if you intentionally want MySQL again:

1. Configure `apps/api/.env` with `DATABASE_URL` and `JWT_SECRET`
2. Run migrate/seed against MySQL
3. Start `npm run dev:api`
4. Start the web app with `VITE_USE_LIVE_API=true` (and usually `VITE_API_URL=http://localhost:4000`)

Without that flag, the web app ignores the backend.

## Documentation

- `docs/WEEK4_ACCEPTANCE.md` - acceptance matrix
- `docs/WEEK4_TEAM_DEMO.md` - demo notes
- `docs/ARCHITECTURE.md` - domain notes
- `apps/web/public/images/USAGE.md` - asset rights

## Known limitations

- Data is per-browser. Clearing site data removes registrations and demo edits until you reset/reseed.
- Simulated payments do not talk to Stripe.
- The archived Next.js app under `archive/` is reference-only.
