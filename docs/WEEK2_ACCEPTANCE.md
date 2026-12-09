# Week 2 acceptance scenarios (Member 3)

Fictional monthly rental first. Run with Members 1 and 2 against a seeded database.

**Closeout date:** 2026-12-02  
**Core Week 2 booking path:** COMPLETE (browser + API integrity)

**Accounts**

- Tenant: `tenant.active@letwell.test` / `Password123!`
- Manager: `manager.north@letwell.test` / `Password123!`
- Admin: `admin@letwell.test` / `Password123!`

Use a monthly approved listing such as Clerkenwell (from seed).

## Scenario pack

| ID | Scenario | Expected | Actual | Result | Evidence |
|---|---|---|---|---|---|
| A1 | Real sign-in | JWT session; approved tenant workspace | Signed in as James Okonkwo at `/app/tenant` | PASS | `docs/evidence/week2/A1-tenant-workspace.png` |
| A2 | Request booking | PENDING; quote = 3 x monthly | Clerkenwell 2029-01-01 to 2029-04-01; quote £6,450 (3 x £2,150); status PENDING | PASS | `docs/evidence/week2/A2-booking-quote-submit.png`, `A2-tenant-pending-bookings.png` |
| A3 | Manager approve | Rental ACTIVE; 3 invoices DUE; APPROVED | Invoice sum 645000 = quoted 645000; 3 invoices | PASS | API closeout + `A3-A6-manager-queue.png` |
| A4 | Refresh persistence | Same booking/rental/invoices after refresh | Tenant bookings page reloaded from MySQL; APPROVED + invoices remain | PASS | Browser reload of `/app/tenant/bookings` |
| A5 | Idempotent approve | Same rental id; no duplicate invoices | `created=false`, same rental id, invoice count 3 | PASS | API approve repeated |
| A6 | Reject booking | REJECTED; no rental | Balham booking rejected; `rental=null`; UI shows REJECTED | PASS | `A3-A6-manager-queue.png` + API |
| A7 | Invalid dates | 400; end after start required | `endDate must be after startDate` | PASS | API |
| A8 | Conflicting reservation | Cannot create/approve overlap | Create blocked with 409 approved conflict | PASS | API |
| A9 | Suspension | Leaves public search; blocks bookings | Islington removed from public list; booking returns not available; then restored | PASS | API |

## Pricing unit samples

| Unit | Listing used | Quote check | Invoice sum matches quote | Result |
|---|---|---|---|---|
| MONTHLY | Wapping / Clerkenwell | 3 months | Yes | PASS |
| DAILY | Kensington townhouse suite | 3 days | Yes | PASS |
| NIGHTLY | Camden warehouse conversion | 3 nights | Yes | PASS |
| EVENT | None seeded | - | - | UNVERIFIED (no EVENT listing in seed) |

**Owner for EVENT sample listing + UI copy:** Member 1 + Member 3 · due Week 4

## Dashboard cards

| Card | Was | Now | Owner / due |
|---|---|---|---|
| Tenant booking/rental counts + next action | Static copy | Live via `GET /api/me/dashboard` | Done in Week 2 closeout |
| Manager listing + pending booking counts | Static | Live via dashboard API | Done in Week 2 closeout |
| Admin pending manager apps / pending listings | Static numbers | Live via dashboard API | Done in Week 2 closeout |
| Admin active managers count | Static | Needs dedicated count endpoint | Member 1 · Week 4 |
| Admin platform fees / income chart | Static demo | Needs Stripe earnings data | Member 1 + 4 · Week 3-4 |
| Tenant "next rent due" money card | Static £2,150 | Replaced with live rental count; pay amount needs invoice due query | Member 2 · Week 3 |

## Lifecycle (verified behaviour)

```text
Tenant signs in (JWT)
  -> submits booking (PENDING + server quote)
    -> manager approves once
      -> rental + invoice schedule (one transaction)
        -> refresh still shows saved records
    -> manager rejects
      -> REJECTED, no rental
    -> overlapping request
      -> 409, no second rental
    -> admin suspends listing
      -> hidden from public search; new bookings blocked
```

## Defects fixed during closeout

- Footer still said PostgreSQL; corrected to MySQL (`site-footer.tsx`)
- Manager queue pluralisation "invoice s" corrected
- Workspace dashboard cards connected to existing `/api/me/dashboard` where data already existed
