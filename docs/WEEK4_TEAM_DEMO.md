# Letwell - full project demo for four members

Share this with the whole team. Each member shows **their work on the project so far** (Weeks 1-4 combined), not a Week-4-only task list.

**Product:** Letwell - rental property management  
**Stack:** Express 5 API · Prisma/MySQL · Vite React · TypeScript · Tailwind  
**Password for all seeded accounts:** `Password123!`

---

## How the four roles fit together

```text
Member 3                Member 4
Public website    +     Design system / manager + admin UX
        \              /
         \            /
          Member 2 --- Frontend screens (auth, tenant, wiring)
                |
                | calls
                v
          Member 1 --- Express API + MySQL + business rules
```

| Member | Owns | One-line pitch |
|---|---|---|
| **1** | Backend and MySQL | The brain - API, database, rules, payments, integrity |
| **2** | Frontend and verification | The hands - auth shell, tenant screens, API wiring |
| **3** | Public experience and evidence | The shop window - public site, copy, acceptance proof |
| **4** | Design, admin/manager, coordination | The staff tools - design system, moderation, ops screens |

---

## Start before the demo

```powershell
cd C:\Users\Gaurav\Pictures\Letwell_Management_Gaur
npm install
npm run db:migrate -w @letwell/api
npm run db:seed -w @letwell/api
npm run dev:api
```

Second terminal:

```powershell
cd C:\Users\Gaurav\Pictures\Letwell_Management_Gaur
npm run dev:web
```

| URL | Check |
|---|---|
| http://localhost:5173 | Web app |
| http://localhost:4000/api/health | `ok: true`, `database: up`, `authFileMode: false` |

Use **Sign out** or Incognito between roles.

### Seeded logins

| Email | Role |
|---|---|
| `admin@letwell.test` | Admin |
| `manager.north@letwell.test` | Manager |
| `tenant.active@letwell.test` | Tenant |
| `dual@letwell.test` | Tenant + Manager |
| `manager.pending@letwell.test` | Pending manager application |
| `tenant.pending@letwell.test` | Pending tenant |
| `tenant.suspended@letwell.test` | Suspended tenant |

---

## Suggested order (about 12 minutes)

1. Member 3 - public site  
2. Member 1 - API and rules (with Member 2/4 screens open)  
3. Member 2 - register, sign-in, tenant journey  
4. Member 4 - manager and admin tools  
5. Member 3 - close with evidence  

---

## Member 1 - Backend and MySQL

**What you built across the project**

| Period | What to claim |
|---|---|
| Week 1 | Express API, Prisma/MySQL, JWT register/login/me, roles, seed, health |
| Week 2 | Booking quote/create, manager approve/reject, rental + invoices, overlap guards, pricing units |
| Week 3 | Invoice Checkout, Stripe webhook, earnings, overdue reminders API |
| Week 4 | Listing create APIs, poll settlement, maintenance assign/status, final MySQL config, README |

**How to show it (2-3 minutes)**

1. Open http://localhost:4000/api/health  
   Say: MySQL is up; final demo uses MySQL auth (`authFileMode: false`).
2. While Member 2 is on sign-in / tenant screens, say:  
   - JWT is issued on login; every protected route reloads status and roles from MySQL  
   - Tenants register as approved; managers stay pending until admin approval  
3. While a booking is approved on screen, say:  
   - Server calculates the quote  
   - Approve is transactional: one rental + invoice schedule  
   - Overlap is blocked; repeat approve does not duplicate invoices  
4. On invoices / earnings, say:  
   - Money is integer pence (GBP)  
   - Checkout + webhook + return-page poll settlement exist  
   - If Stripe keys are missing, say that clearly - do not claim a live card payment  
5. Point to docs: `README.md`, `docs/WEEK4_CONTRACTS.md`, `docs/WEEK2_BOOKING_CONTRACTS.md`

**Lines you can say**

> I own the API and MySQL. The browser never decides permissions or money alone. Booking approval, invoices, payments and maintenance status all persist in the database.

---

## Member 2 - Frontend and verification

**What you built across the project**

| Period | What to claim |
|---|---|
| Week 1 | Vite React app, sign-in/register, JWT storage, workspace shells, pending/rejected/suspended screens |
| Week 2 | Property booking form, tenant bookings/rentals screens, permission UX |
| Week 3 | Tenant invoices, Checkout return / cancel / retry UI |
| Week 4 | Next-invoice dashboard card, role-guarded routes, maintenance request UI |

**How to show it (3 minutes)**

1. `/register` - create a new tenant (or explain with `tenant.active@letwell.test`)  
2. Sign out → sign in again → `/app/tenant`  
   Show live counts and **next invoice** card  
3. Optional: sign in as `tenant.pending@letwell.test` or `tenant.suspended@letwell.test`  
   Show the status screen (not a blank error)  
4. `/search` → open a home → request a booking with future dates  
5. After manager approves: `/app/tenant/bookings` then `/app/tenant/invoices`  
6. Open an invoice → show Pay (full / instalment)  
7. `/app/tenant/maintenance` - raise a repair on an active rental  

**Lines you can say**

> I wire the React app to the real API. Auth, tenant bookings, invoices and repairs are not mock screens - they call Express and keep state after refresh.

---

## Member 3 - Public experience and evidence

**What you built across the project**

| Period | What to claim |
|---|---|
| Week 1 | Journeys, homepage/search/detail content, HD images, product notes |
| Week 2 | Public search/detail polish; Week 2 acceptance scenarios |
| Week 3 | Week 3 acceptance rows (pass / blocked) |
| Week 4 | Final acceptance matrix, demo script, screenshots, report evidence |

**How to show it (2-3 minutes)**

1. Open `/` - brand hero, curated homes, clear CTA  
2. `/search` - location, pricing unit (Monthly / Daily / Nightly / **Event**), price range, URL filters  
3. Open **Richmond riverside event house** (or any approved listing)  
   Show photos, amenities, price unit, booking story  
4. Close the whole demo from evidence:  
   - `docs/WEEK2_ACCEPTANCE.md`  
   - `docs/WEEK3_ACCEPTANCE.md`  
   - `docs/WEEK4_ACCEPTANCE.md`  
   - `docs/evidence/week2/` and `docs/evidence/week4/`  

**Lines you can say**

> I own the public shop window and the proof. We demo from the real app and mark PASS or BLOCKED from what we actually observed - including that live Stripe still needs test keys.

---

## Member 4 - Design, manager/admin, coordination

**What you built across the project**

| Period | What to claim |
|---|---|
| Week 1 | Assessment, design tokens/components, README setup, task organisation |
| Week 2 | Manager booking queue; admin moderation states |
| Week 3 | Earnings pages; maintenance UI coordination |
| Week 4 | Manager create-listing page; admin reminder button; live platform fee card; rehearsal |

**How to show it (3 minutes)**

1. Point out shared UI (buttons, inputs, Letwell colours/typography) on any screen  
2. Sign in as `admin@letwell.test` → `/app/admin` then `/app/admin/moderation`  
   - Approve pending manager (`manager.pending@letwell.test`)  
   - Approve pending listing  
   - Optional suspend  
   - **Generate overdue invoice reminders** twice  
3. Sign in as `manager.north@letwell.test`  
   - `/app/manager` portfolio  
   - `/app/manager/properties` create listing + photo + submit  
   - `/app/manager/bookings` approve/reject  
   - `/app/manager/earnings`  
4. `/app/admin/maintenance` - assign worker → In progress → Resolved with history  

**Lines you can say**

> I keep the product looking consistent and give managers and admins clear next actions - approve people, moderate listings, review bookings, assign repairs and see earnings.

---

## End-to-end story (if you run it as one continuous path)

Use this if the team prefers one flow instead of four separate slots:

1. **Member 3** - public home + EVENT search + detail  
2. **Member 2** - register/sign-in as tenant  
3. **Member 4** - admin approvals + manager listing/booking  
4. **Member 2** - tenant bookings + invoices (+ Pay if Stripe ready)  
5. **Member 2 / 4** - raise and resolve maintenance  
6. **Member 1** - narrate integrity while screens are visible  
7. **Member 3** - acceptance close  

---

## Honest open item (everyone)

Live Stripe Checkout needs `STRIPE_SECRET_KEY` in `apps/api/.env`.  
If keys are missing: show the Pay button / config message and say settlement code is ready. Do **not** claim a successful card payment.

---

## Copy-paste message for the group

```text
Team demo pack: docs/WEEK4_TEAM_DEMO.md

This is the FULL PROJECT demo by member role (not Week 4 only).

Member 1: API, MySQL, booking/payment/maintenance rules, health, README
Member 2: Auth shell, tenant workspace, booking/invoices/maintenance UI
Member 3: Public home/search/detail + acceptance evidence close
Member 4: Design system, admin moderation, manager listings/bookings, earnings, repairs

Password: Password123!
Web: http://localhost:5173
API: http://localhost:4000/api/health

Do not claim live Stripe payment unless keys are set.
```

---

## Related files

| File | Use |
|---|---|
| `docs/FOUR_MEMBERS_IMPLEMENTATION.md` | Full role explanation |
| `docs/WEEK2_ACCEPTANCE.md` | Booking path evidence |
| `docs/WEEK3_ACCEPTANCE.md` | Payments / maintenance evidence |
| `docs/WEEK4_ACCEPTANCE.md` | Final matrix |
| `docs/evidence/` | Screenshots |
| `README.md` | Setup on a fresh machine |
