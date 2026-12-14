# Letwell Week 4 - team demo pack

Share this file with all four members. Use it for rehearsal and the assessed presentation.

**Product:** Letwell rental property management  
**Stack:** Express API + Prisma/MySQL + Vite React  
**Password for all seeded accounts:** `Password123!`

---

## How to start (Windows PowerShell)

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

| URL | Purpose |
|---|---|
| http://localhost:5173 | Web app |
| http://localhost:4000/api/health | API health (`ok: true`, `authFileMode: false`) |

Leave `AUTH_FILE_MODE` unset or `false` in `apps/api/.env`.

Optional Stripe (live card payment only):

```powershell
# After setting STRIPE_SECRET_KEY in apps\api\.env
stripe listen --forward-to localhost:4000/api/payments/webhook
```

---

## Seeded accounts

| Email | Role | Use in demo |
|---|---|---|
| `admin@letwell.test` | Admin | Moderation, reminders, maintenance assignment |
| `manager.north@letwell.test` | Manager | Create listing, approve bookings, earnings |
| `tenant.active@letwell.test` | Tenant | Bookings, invoices, raise repairs |
| `dual@letwell.test` | Tenant + Manager | Dual-role switcher (optional) |
| `manager.pending@letwell.test` | Pending manager | Admin approve/reject |
| `tenant.pending@letwell.test` | Pending tenant | Status screen (optional) |
| `tenant.suspended@letwell.test` | Suspended tenant | Blocked workspace (optional) |

Tip: use Incognito windows, or **Sign out** between roles.

---

## Who does what in the demo

| Order | Member | Role in the talk | Time |
|---|---|---|---|
| 1 | **Member 4** | Open the week; run admin + manager screens | ~3 min |
| 2 | **Member 1** | Explain API / MySQL / money integrity | ~2 min |
| 3 | **Member 2** | Public site + tenant journey | ~3 min |
| 4 | **Member 4** | Maintenance resolve + earnings | ~2 min |
| 5 | **Member 3** | Close with pass / blocked evidence | ~2 min |

---

## Spoken demo script (about 10 minutes)

### 1. Member 4 - open

Say:

> Week 4 is the final MySQL demo. We show register and approvals, find a home, book it, see invoices, handle a repair, and be honest about Stripe if keys are missing.

Hand to Member 3 briefly for the public site, or continue yourself into search.

### 2. Public browse (Member 2 or 3)

1. Open http://localhost:5173  
2. **Browse homes** / Search  
3. Set pricing unit to **Event**  
4. Open **Richmond riverside event house**

Say: visitors only see approved listings; price units are clear (`pcm`, per night, per event).

### 3. Admin moderation (Member 4)

Sign in as `admin@letwell.test` → **Open moderation** (`/app/admin/moderation`)

1. Approve **Priya Shah** (`manager.pending@letwell.test`)  
2. Approve **Pending loft above Broadway Market** (if still pending)  
3. Optional: **Suspend** one listing, show it leaves public search  
4. Click **Generate overdue invoice reminders** twice  
   - First run creates  
   - Second run creates 0 / skips

### 4. Manager tools (Member 4)

Sign in as `manager.north@letwell.test`

1. `/app/manager/properties` - create a listing with a local photo and submit for approval  
2. `/app/manager/bookings` - approve or reject a pending booking  

Say: approve creates one rental and an invoice schedule that persists after refresh.

### 5. Backend integrity (Member 1)

While the booking/invoice screens are visible, say:

1. Final auth is MySQL; file mode stays off for assessment  
2. Money is integer pence (GBP)  
3. Overlapping approved bookings are blocked  
4. Repeat approve is idempotent (no duplicate invoices)  
5. Checkout + webhook + return-page poll settlement are implemented  
6. If Stripe keys are missing, Checkout is blocked and we do not claim a live payment  

Point at: `docs/WEEK4_CONTRACTS.md`, `README.md`, health endpoint.

### 6. Tenant journey (Member 2)

Sign in as `tenant.active@letwell.test`

1. `/app/tenant` - live next-invoice card  
2. Browse a home → request a booking (if not already done)  
3. `/app/tenant/bookings` - APPROVED booking after manager action  
4. `/app/tenant/invoices` - OVERDUE / DUE invoices; open one and show Pay  
5. `/app/tenant/maintenance` - raise a repair on an active rental  

If Stripe is configured: complete test Checkout and show paid balance.  
If not: show Pay, explain the 503 / config message, move on.

### 7. Maintenance + earnings (Member 4)

1. Admin `/app/admin/maintenance`  
   - Assign worker → **In progress** → **Resolved**  
   - Show history (actor + timestamps)  
2. Manager or admin `/app/*/earnings`  
   - Gross / fee / net (empty until a payment settles)

### 8. Close (Member 3)

Read from `docs/WEEK4_ACCEPTANCE.md`:

- **PASS:** MySQL register/login, EVENT search, listing create/approve/suspend, booking approve + overlap, reminders, maintenance, role UI guards  
- **BLOCKED / open:** Stripe Checkout P1-P6 until `STRIPE_SECRET_KEY` is set  

Screenshots: `docs/evidence/week4/`

One closing line:

> End-to-end MySQL path works from public browse through booking, invoices and repairs. Live Stripe payment is the remaining gate.

---

## Member checklist (print or tick in chat)

### Member 1 - Backend and MySQL
- [ ] Health shows MySQL up and `authFileMode: false`  
- [ ] Explain register / manager approval / money in pence  
- [ ] Explain overlap + idempotent approve  
- [ ] State Stripe status honestly  

### Member 2 - Public and tenant UI
- [ ] EVENT search + property detail  
- [ ] Tenant workspace next-invoice card  
- [ ] Bookings + invoices screens  
- [ ] Raise maintenance request  
- [ ] Pay flow only if Stripe keys exist  

### Member 3 - Evidence and report
- [ ] Drive or narrate acceptance PASS vs BLOCKED  
- [ ] Point to `docs/evidence/week4/`  
- [ ] Keep the close to observed results only  

### Member 4 - Manager and admin UI
- [ ] Open and close the demo  
- [ ] Admin moderation + reminders twice  
- [ ] Manager create listing + booking queue  
- [ ] Maintenance resolve + earnings pages  

---

## Copy-paste message for the group chat

```text
Team - Week 4 demo pack is in docs/WEEK4_TEAM_DEMO.md

Start:
npm run db:seed -w @letwell/api
npm run dev:api
npm run dev:web
Web: http://localhost:5173
Password: Password123!

Order:
1) Member 4 open + admin/manager screens
2) Member 1 API / integrity / Stripe honesty
3) Member 2 public + tenant invoices/maintenance
4) Member 4 maintenance resolve + earnings
5) Member 3 close from WEEK4_ACCEPTANCE.md

Do not claim a live card payment unless STRIPE_SECRET_KEY is set.
```

---

## Related files

| File | Use |
|---|---|
| `docs/WEEK4_TEAM_DEMO.md` | This shared demo pack |
| `docs/WEEK4_DEMO_SCRIPT.md` | Shorter rehearsal script |
| `docs/WEEK4_ACCEPTANCE.md` | Pass / blocked matrix |
| `docs/WEEK4_CONTRACTS.md` | API contracts |
| `docs/FOUR_MEMBERS_IMPLEMENTATION.md` | Role ownership |
| `docs/evidence/week4/` | Screenshots |
| `README.md` | Fresh machine setup |
