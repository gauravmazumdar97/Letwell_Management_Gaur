# Letwell - member task sheet

Send this to the team. It records what is already done and what remains open for the final demo.

**Project:** Letwell rental management  
**Stack:** Express 5 API + Prisma/MySQL + Vite React  
**Brand:** Letwell · UK English · GBP  

**How to run (short):**

```powershell
cd "C:\Users\Gaurav\Pictures\Letwell_Management_Gaur"
npm install
npm run db:migrate -w @letwell/api
npm run db:seed -w @letwell/api
npm run dev:api
# second terminal
npm run dev:web
```

- Web: http://localhost:5173  
- API: http://localhost:4000/api/health  
- Password for all seeded accounts: `Password123!`
- Leave `AUTH_FILE_MODE` unset/false for the assessed demo

---

## Seeded logins

| Email | Role(s) |
|---|---|
| `admin@letwell.test` | Admin |
| `manager.north@letwell.test` | Manager |
| `tenant.active@letwell.test` | Tenant |
| `dual@letwell.test` | Tenant + Manager |
| `manager.pending@letwell.test` | Pending manager application |
| `tenant.pending@letwell.test` | Pending tenant |
| `tenant.suspended@letwell.test` | Suspended tenant |

---

## Week 4 ownership (final)

| Member | Responsibility | Status |
|---|---|---|
| 1 · Backend and MySQL | MySQL auth final config, migrations/seed, listing create APIs, payment integrity, README | Done except live Stripe without keys |
| 2 · Public and tenant UI | Real registration, tenant invoices/Checkout UI, next-invoice card, role route guards | Done; Checkout live path blocked on keys |
| 3 · Testing evidence and report | Acceptance matrix, screenshots, demo script | `docs/WEEK4_ACCEPTANCE.md`, `docs/WEEK4_DEMO_SCRIPT.md`, `docs/evidence/week4/` |
| 4 · Manager and admin UI | Listing create, moderation, earnings, reminder button, rehearsal | Done for non-Stripe paths |

---

## Still open (do not mark project complete until closed)

1. Set `STRIPE_SECRET_KEY` (test mode) in `apps/api/.env`
2. Optional: install Stripe CLI and set `STRIPE_WEBHOOK_SECRET`
3. Re-run Checkout full + instalment, cancel/retry, duplicate settlement, earnings reconcile
4. Record payment screenshots into `docs/evidence/week4/` and flip P1–P6 to PASS in `docs/WEEK4_ACCEPTANCE.md`

Demo script: `docs/WEEK4_DEMO_SCRIPT.md`

---

## Key folders

| Path | Purpose |
|---|---|
| `apps/api` | Backend |
| `apps/web` | Frontend |
| `docs/` | Plans, acceptance, this task sheet |
| `archive/nextjs-sqlite-letwell/` | Old prototype (reference only) |
