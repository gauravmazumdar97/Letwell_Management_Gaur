# Letwell - four members implementation and explanation

This document explains how the project is split across **four members**, what each person builds, and how the pieces connect.

**Product:** Letwell - rental property management platform  
**Stack:** Express 5 API · Prisma · MySQL · Vite · React · TypeScript · Tailwind  

---

## How the four roles work together

```text
Member 3                Member 4
Public website    +     Design system / admin UX
        \              /
         \            /
          Member 2 --- Frontend screens (all workspaces)
                |
                | calls
                v
          Member 1 --- Express API + MySQL + business rules
```

- **Member 1** owns the server, database and rules. Nothing important is trusted to the browser alone.
- **Member 2** owns the React app wiring: auth, forms, API calls, tenant flows and verification.
- **Member 3** owns the public visitor experience and product narrative (search, detail, copy, research).
- **Member 4** owns design consistency, manager/admin screens coordination and team tracking.

If Member 2 builds a booking button before Member 1 finishes the booking API, the button must stay disabled or show "coming soon". Vertical slices land only when UI + API + database agree.

---

## Member 1 - Backend and integration

### Responsibility

Build and maintain the **authoritative backend**.

### What this member implements

| Area | Explanation |
|---|---|
| Express API | Routes under `apps/api` (`/api/auth`, `/api/properties`, later bookings, payments, maintenance) |
| MySQL + Prisma | Schema, migrations, seed data |
| JWT auth | Login/register tokens; re-check account status on protected routes |
| Roles | `TENANT`, `MANAGER`, `ADMIN` grants; dual-role support |
| Business rules | Pricing, booking conflicts, rental creation, invoice generation |
| Stripe (Week 3) | Checkout, webhook signature checks, earnings, fee snapshots |
| Maintenance APIs (Week 4) | Status transitions, worker assignment |
| Integrity | Transactions so approve-booking cannot leave half-created rentals |

### Week-by-week (Member 1)

| Week | Implementation focus |
|---|---|
| 1 | API setup, MySQL, JWT, env, seed (**done**) |
| 2 | Booking approve/reject, rental + invoices, pricing, conflict prevention |
| 3 | Stripe test payments, webhooks, payment allocation, earnings |
| 4 | Maintenance APIs, overdue reminders |
| 5 | Fix authz/integrity bugs found in testing |
| 6 | Fresh setup, migrations, seed recovery docs |

### Why this role matters

The frontend can look finished while still being unsafe. Member 1 makes sure:

- only approved users reach protected data  
- managers cannot touch other managers' properties  
- booking approval cannot double-book a home  
- payments and earnings match stored records  

---

## Member 2 - Frontend and verification

### Responsibility

Build the **React application behaviour** and prove it works against the real API.

### What this member implements

| Area | Explanation |
|---|---|
| Auth shell | Sign-in, register, token storage, logout |
| Workspace routing | Tenant / manager / admin areas from server-verified roles |
| Account states | Pending, rejected, suspended screens |
| Tenant screens | Booking request, rentals, invoices/payments (as APIs land) |
| API integration | TanStack Query + fetch to Express |
| Forms | React Hook Form + Zod matching API validation |
| Verification | Permission tests, conflict/retry cases, responsive checks |

### Week-by-week (Member 2)

| Week | Implementation focus |
|---|---|
| 1 | Auth shell, workspace shells, baseline checks (**done**) |
| 2 | Tenant booking/rental screens; permission and conflict tests |
| 3 | Invoice, payment and receipt screens; failure/retry UX |
| 4 | Tenant maintenance + notification screens |
| 5 | Full user journeys and responsive defect fixes |
| 6 | Final interface polish and application checks |

### Why this role matters

Member 2 turns Member 1's APIs into usable screens and catches mistakes early:

- wrong role still blocked  
- unpaid invoice pay flow works once, not twice  
- errors are readable, not blank failures  

---

## Member 3 - Product research and public experience

### Responsibility

Make the **public website** credible and explain the product clearly for demos and the report.

### What this member implements

| Area | Explanation |
|---|---|
| Public homepage | Brand-led hero, curated homes, clear CTA |
| Search | Location, category, pricing unit, price range, URL filters |
| Property detail | Photos, amenities, price units, availability story |
| Content | UK English copy, realistic listings, empty/error states |
| Research | Compare Airbnb / Rightmove / Stripe patterns; write journey notes |
| Report evidence | Screenshots and descriptions taken from the working app |

### Week-by-week (Member 3)

| Week | Implementation focus |
|---|---|
| 1 | Journeys, public copy, home/search/detail draft, HD images (**done**) |
| 2 | Public search + detail polished against live API responses |
| 3 | Consolidate requirements/report sections from real behaviour |
| 4 | Search refinement and accessibility |
| 5 | Usability, terminology, report accuracy checks |
| 6 | User guidance and demonstration narrative |

### Why this role matters

Visitors judge Letwell from the public site first. Member 3 ensures:

- listings look real and professional  
- price units are obvious (`pcm`, `per night`, etc.)  
- draft/suspended homes never appear publicly  
- the team can demo and write the report from truth, not invent features  

---

## Member 4 - Design, administration and coordination

### Responsibility

Keep the product **visually consistent**, build **manager/admin UX**, and keep the team aligned.

### What this member implements

| Area | Explanation |
|---|---|
| Design system | Colours, typography, spacing, shared components |
| Manager workspace | Properties, photos, booking review, earnings views |
| Admin workspace | Approvals, moderation, users, categories, income reports |
| States | Draft / pending / approved / rejected / suspended explained clearly |
| Coordination | Task board, handoffs, acceptance tracking |
| Diagrams | Architecture / ER alignment with the real schema |

### Week-by-week (Member 4)

| Week | Implementation focus |
|---|---|
| 1 | Assessment, design tokens, components, task organisation (**done**) |
| 2 | Manager property + booking screens and moderation states |
| 3 | Admin approvals + income screens; assessed API demo coordination |
| 4 | Maintenance assignment, status history, ops views |
| 5 | Acceptance testing and defect tracking |
| 6 | Contribution evidence, final acceptance, handover |

### Why this role matters

Without Member 4:

- screens look inconsistent  
- managers/admins lack clear next actions  
- team work overlaps or gets stuck waiting  

Member 4 is the bridge between design quality and operational screens.

---

## Shared Week 1 outcome (already delivered)

All four members' Week 1 outcomes combine into one runnable demo:

1. Visitor browses HD property photos on the public site (Member 3 + 4 design)  
2. User registers or signs in (Member 1 API + Member 2 UI)  
3. Approved role opens the correct workspace (Member 1 grants + Member 2 shell)  
4. Pending/suspended users are blocked with a clear screen (Members 1 + 2)  
5. README explains MySQL + API + web setup (Member 4 coordination / docs)

**Demo accounts password:** `Password123!`

---

## Week 2 handoff (implemented slice)

| Member | Delivered | Evidence |
|---|---|---|
| 1 | Booking create/list/approve/reject, server quotes, atomic rental + invoices, overlap guards, moderation APIs | `apps/api` + `docs/WEEK2_BOOKING_CONTRACTS.md` |
| 2 | Real JWT sign-in/register/`/me`, property booking form, tenant bookings/rentals/invoices UI | `apps/web` auth + booking pages |
| 3 | Acceptance scenarios for monthly flow, reject, invalid dates, conflicts, suspension | `docs/WEEK2_ACCEPTANCE.md` |
| 4 | Manager booking queue approve/reject; admin moderation (apps, listing approve/suspend) | `/app/manager/bookings`, `/app/admin/moderation` |

**Exit check (browser + API closeout 2026-12-02):** tenant JWT booking on monthly listing -> manager approve creates 3 invoices matching quote -> refresh persists -> repeat approve idempotent -> reject/overlap/suspension verified. Evidence in `docs/WEEK2_ACCEPTANCE.md` and `docs/evidence/week2/`. Core Week 2 path marked COMPLETE; remaining open items owned into Week 3-4.

---

## Week 3 handoff (payments, offline auth, maintenance)

| Member | Delivered | Evidence |
|---|---|---|
| 1 | File-mode auth, Stripe Checkout/webhook/earnings services, invoice routes | `AUTH_FILE_MODE`, `docs/WEEK3_CONTRACTS.md`, `docs/WEEK3_RUNBOOK.md` |
| 2 | Register/sign-in for file mode, tenant invoices/Checkout return UI, reminders list | `/app/tenant/invoices` |
| 3 | Acceptance rows with pass/blocked status | `docs/WEEK3_ACCEPTANCE.md` |
| 4 | Maintenance API + UI, manager/admin earnings pages | `/app/*/maintenance`, `/app/*/earnings` |

**Verified locally:** file register/login/me + MySQL-route block; payable invoices from Week 2; maintenance SUBMITTED→RESOLVED; overdue reminder dedupe.  
**Blocked without credentials/elevation:** live Stripe Checkout; stopping MySQL service without admin rights.

## Week 4 handoff (final MySQL demo)

| Member | Delivered | Evidence |
|---|---|---|
| 1 | MySQL final auth config, manager listing create APIs, poll settlement, seed EVENT/DRAFT/PENDING/OVERDUE, README | `docs/WEEK4_CONTRACTS.md`, `docs/WEEK4_ACCEPTANCE.md` |
| 2 | Tenant next-invoice card, role-guarded routes, Checkout UI retained | `/app/tenant`, `/app/tenant/invoices` |
| 3 | Acceptance matrix, demo script, screenshots | `docs/WEEK4_DEMO_SCRIPT.md`, `docs/evidence/week4/` |
| 4 | Manager create-listing page, admin reminder button, live platform fee card | `/app/manager/properties`, `/app/admin/moderation` |

**Verified locally:** MySQL register/login; EVENT search; listing create/approve/suspend; booking approve + overlap; reminders; maintenance SUBMITTED→RESOLVED; role UI guards.  
**Still open:** live Stripe Checkout P1–P6 until `STRIPE_SECRET_KEY` is set.

## Simple explanation you can say in a meeting

> We are four people on one product.  
> Member 1 builds the brain (API and database).  
> Member 2 builds the hands (screens that call the API and tests).  
> Member 3 builds the shop window (public website and product story).  
> Member 4 builds the look and the staff tools (design system, manager/admin, coordination).  
> Weeks 1-4 deliver the MySQL demo path from register to booking, invoices, maintenance and admin moderation. Stripe test payment stays open until keys are configured.

---

## Related files

| File | Use |
|---|---|
| `docs/MEMBER_TASKS.md` | Checklist to send in chat |
| `docs/BUILD_PLAN.md` | Full six-week plan |
| `docs/ARCHITECTURE.md` | Technical structure |
| `docs/REPOSITORY_ASSESSMENT.md` | What existed before Express/MySQL |
| `README.md` | How to run locally |
