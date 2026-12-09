# Week 3 contracts (invoice, payment, maintenance)

Money is integer pence. Currency defaults to `GBP`.

## Auth modes

| Mode | Flag | Behaviour |
|---|---|---|
| MySQL (default) | `AUTH_FILE_MODE` unset/false | Existing Prisma users |
| File (dev only) | `AUTH_FILE_MODE=true` and `NODE_ENV=development` | Demo accounts in `apps/api/data/demo-accounts.json` |

File mode: tenant-only registration, hashed passwords, JWT sessions, survives API restart. File users cannot use MySQL-backed booking/payment/maintenance routes (clear 403).

## Payments

### `GET /api/invoices` (tenant)
Lists invoices for the signed-in tenant (via rentals).

### `GET /api/invoices/:id` (tenant / owning manager / admin)
Invoice detail with payments and outstanding balance.

### `POST /api/invoices/:id/checkout` (tenant)
```json
{ "mode": "full" }
{ "mode": "instalment", "instalmentPence": 50000 }
```
Returns `{ checkoutUrl, paymentId, sessionId }`. Amount cannot exceed outstanding balance. Concurrent/open sessions are reused or blocked so collected attempts never exceed outstanding.

### `GET /api/payments/checkout-status?session_id=` (tenant)
Poll after Stripe return: `pending` | `paid` | `cancelled`.

### `POST /api/payments/webhook` (Stripe)
Raw body + signature. Idempotent via `PaymentAttempt.stripeEventId`.

### `GET /api/earnings` (manager / admin)
Gross, fee, net totals and per-payment rows.

### `POST /api/invoices/reminders/overdue` (admin)
Creates one in-app notification per overdue unpaid invoice. Reruns create no duplicates.

## Maintenance

### `POST /api/maintenance` (tenant)
```json
{ "rentalId": "...", "title": "...", "description": "...", "category": "PLUMBING", "urgency": "MEDIUM" }
```

### `GET /api/maintenance` (tenant / manager / admin)
Scoped by role.

### `POST /api/maintenance/:id/assign` (admin)
```json
{ "workerId": "..." }
```
Transition: `SUBMITTED` -> `ASSIGNED`.

### `POST /api/maintenance/:id/status` (admin)
```json
{ "status": "IN_PROGRESS" | "RESOLVED", "note": "optional" }
```
Allowed: `ASSIGNED` -> `IN_PROGRESS` -> `RESOLVED`.

History records actor + timestamp on every change.
