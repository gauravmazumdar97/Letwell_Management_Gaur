# Week 4 demo script (Windows PowerShell)

Shared password for seeded accounts: `Password123!`

## Prepare

```powershell
cd C:\Users\Gaurav\Pictures\Letwell_Management_Gaur
# Confirm AUTH_FILE_MODE is not set to true in apps\api\.env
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

Optional Stripe (required for live card payment):

```powershell
# After installing Stripe CLI and setting STRIPE_SECRET_KEY in apps\api\.env
stripe listen --forward-to localhost:4000/api/payments/webhook
```

URLs: web http://localhost:5173 · API http://localhost:4000/api/health

## Spoken flow (about 8 minutes)

1. **Member 3** opens the public home and search. Filter by pricing unit including **Event**. Open Richmond event house detail.
2. **Member 2** registers a fresh tenant (MySQL), signs out, signs in again, opens `/app/tenant`.
3. **Member 4** signs in as `admin@letwell.test`. Approve `manager.pending@letwell.test` (or reject a disposable applicant). Approve the seeded pending Broadway Market loft. Show suspend on an approved listing, then restore if needed for the rest of the demo.
4. **Member 4** as `manager.north@letwell.test` opens `/app/manager/properties`, creates a listing with a local photo, submits if still draft, then opens the booking queue.
5. **Member 2** as tenant finds an approved home, requests a booking, then shows bookings/rentals/invoices after manager approval.
6. **Member 1** narrates API integrity: overlap blocked, repeat approve idempotent, money in pence, Checkout + poll/webhook settlement.
7. **Member 2** pays an outstanding invoice in Stripe test mode (if keys present). Show balance and history.
8. **Member 4** opens manager/admin earnings (gross, fee, net).
9. **Member 4** on moderation runs **Generate overdue invoice reminders** twice; second run creates zero.
10. **Member 2 / 4** raise a repair, assign worker, move Submitted → Assigned → In progress → Resolved with history visible.
11. **Member 3** closes from `docs/WEEK4_ACCEPTANCE.md`: pass / blocked rows only.

## If Stripe keys are missing

Stop after showing the Pay buttons and the 503/configuration message. Say poll settlement and webhook paths are implemented and waiting on `STRIPE_SECRET_KEY`. Do not claim a live card payment.
