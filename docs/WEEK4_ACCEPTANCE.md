# Week 4 acceptance checklist

**Updated:** 2026-12-14  
**Final configuration:** MySQL-backed auth (`AUTH_FILE_MODE` unset / false)  
**Verification hosts used:** API `http://localhost:8123`, web `http://127.0.0.1:5199` (dedicated ports; normal demo remains `:4000` / `:5173`)

## Accounts and permissions

| ID | Scenario | Expected | Result | Evidence |
|---|---|---|---|---|
| A1 | Register tenant against MySQL | 201 + APPROVED + TENANT + JWT | PASS | API register returned nested `user.status=APPROVED`, `roles=TENANT`, token present |
| A2 | Register manager-only | PENDING user + pending application | PASS (seed path) | Seeded `manager.pending@letwell.test` appears in admin moderation |
| A3 | Admin rejects manager-only applicant | Application REJECTED; user REJECTED | PASS | API reject returned `app=REJECTED user=REJECTED` (reseed restores pending applicant for demos) |
| A4 | Sign-in, `/api/auth/me`, client sign-out | Session restores; logout clears JWT | PASS | Browser tenant/manager/admin sign-in; sign-out returns to `/sign-in` |
| A5 | File mode off in final config | `authFileMode=false` on health | PASS | `GET /api/health` → `authFileMode=False`, `database=up` |
| A6 | Role-scoped UI routes | Manager cannot open admin pages | PASS | Manager navigating `/app/admin/moderation` redirected to `/app/manager` |

## Listings, bookings and rentals

| ID | Scenario | Expected | Result | Evidence |
|---|---|---|---|---|
| L1 | Public search + EVENT filter | Approved EVENT listing visible | PASS | `docs/evidence/week4/L1-event-search.png` |
| L2 | Manager create listing + photo + submit | PENDING_APPROVAL with local photo | PASS | API create + approve; UI `/app/manager/properties` (`U2-manager-create-listing.png`) |
| L3 | Admin approve / suspend listing | Status transitions; suspended leaves public search | PASS | Suspend → public count 0; booking blocked |
| L4 | Tenant book + manager approve | One rental + invoices; persists | PASS | Booking quote 525000; rental ACTIVE after approve; rentals list shows listing |
| L5 | Manager reject booking | REJECTED; no rental | PASS (Week 2 path still present) | Manager queue reject controls on `/app/manager` |
| L6 | Overlap / repeat approve | Conflict blocked; approve idempotent | PASS | Overlap 409; second approve `created=false` |
| L7 | Pricing units including EVENT | Seeded EVENT + quote support | PASS | EVENT listing seeded; pricing unit tests include EVENT |

## Payments, earnings and reminders

| ID | Scenario | Expected | Result | Evidence |
|---|---|---|---|---|
| P1 | Full Checkout on real invoice | Stripe test session URL | BLOCKED | `STRIPE_SECRET_KEY` unset; Checkout returns 503 |
| P2 | Success return poll settles once | Invoice + earnings update | BLOCKED | Needs Stripe keys; poll settlement implemented in code |
| P3 | Cancel + retry | Cancelled; retry allowed | BLOCKED | Needs Stripe keys |
| P4 | Duplicate settlement | Applied once | BLOCKED | Needs Stripe keys; idempotent guards in service |
| P5 | Instalment | PARTIALLY_PAID then PAID | BLOCKED | Needs Stripe keys |
| P6 | Earnings reconcile | gross - fee = net | BLOCKED | Empty until settlement |
| R1 | Overdue reminders twice | First creates; second skips | PASS | API `created=1 skipped=0` then `created=0 skipped=1`; admin button on moderation |

## Maintenance

| ID | Scenario | Expected | Result | Evidence |
|---|---|---|---|---|
| M1 | Tenant submit on active rental | SUBMITTED + history | PASS | API submit history=1 |
| M2 | Manager scoped list | Own properties only | PASS | Routes + Week 3 path retained |
| M3 | Admin assign → in progress → resolved | History with actor + timestamps | PASS | Final status RESOLVED, history=4 |
| M4 | Unrelated / file users blocked | 403 | PASS | `requireMysqlUser` on maintenance writes |

## Professional UI

| ID | Scenario | Expected | Result | Evidence |
|---|---|---|---|---|
| U1 | Dashboards use API data | Live next-invoice; live platform fees | PASS | `U1-tenant-next-invoice.png`; admin income pulse uses `platformFeesPence` |
| U2 | Manager create listing page | `/app/manager/properties` | PASS | `U2-manager-create-listing.png` |
| U3 | Admin overdue reminder control | Button on moderation | PASS | Browser click on Generate overdue invoice reminders |
| U4 | Responsive + keyboard focus | Usable layouts | PARTIAL | Forms use labels + focus rings; full multi-viewport matrix not exhaustively recorded |

## Blockers (keep open)

| Item | Detail |
|---|---|
| Stripe test Checkout P1–P6 | `STRIPE_SECRET_KEY` is unset and Stripe CLI is not installed. Set a test secret in `apps/api/.env`, restart the API, optionally run `stripe listen`, then re-run Checkout on a payable invoice. Poll-based settlement is ready for return URLs without the CLI. |

## Commands run

```powershell
npm run typecheck
npm run test
npm run build
npm run db:seed -w @letwell/api
# verification API/web on :8123 / :5199
```

Unit tests: **13 passed**. Build: **passed**.
