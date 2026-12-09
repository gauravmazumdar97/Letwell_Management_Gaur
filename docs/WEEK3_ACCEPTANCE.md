# Week 3 acceptance checklist

**Updated:** 2026-12-08

## Offline file auth (`AUTH_FILE_MODE=true`)

| ID | Scenario | Expected | Actual | Result |
|---|---|---|---|---|
| F1 | Register tenant in file mode | 201 + token + APPROVED demo account | Token returned; `authSource=file` | PASS |
| F2 | Duplicate register (different casing) | 409 | Duplicate email rejected | PASS |
| F3 | Login + `/api/auth/me` | JWT session restored | me returns same email/source | PASS |
| F4 | Bad password | 401 | Invalid email or password | PASS |
| F5 | File user opens invoices | Clear 403 MySQL-backed message | 403 with local-demo explanation | PASS |
| F6 | MySQL fully stopped during file auth | Health ok with database down | Could not stop `MySQL57` without elevation; file auth verified with `authFileMode=true` while service remained running | BLOCKED (needs admin stop) · Owner: Member 1 |

## Stripe payments (MySQL mode)

| ID | Scenario | Expected | Result |
|---|---|---|---|
| P0 | Payable invoice exists from Week 2 booking | Tenant has outstanding invoices | PASS (6 invoices; sample outstanding 215000 pence) |
| P1 | Full Checkout for outstanding invoice | Stripe session URL | BLOCKED until `STRIPE_SECRET_KEY` + `stripe listen` are configured · Owner: Member 1 |
| P2 | Return success poll | Pending then paid | BLOCKED (needs Stripe) |
| P3 | Cancel Checkout | Retryable | BLOCKED (needs Stripe) |
| P4 | Duplicate webhook | Applied once | BLOCKED (needs Stripe) · unit path implemented in `settlePaymentFromSession` |
| P5 | Instalment | PARTIALLY_PAID | BLOCKED (needs Stripe) |
| P6 | Earnings reconcile | gross - fee = net | BLOCKED (needs live settlement) · endpoint `GET /api/earnings` mounted |

## Reminders

| ID | Scenario | Expected | Result |
|---|---|---|---|
| R1 | Generate overdue reminders | created/skipped counts | PASS (`scanned=1`, reminder present) |
| R2 | Rerun generator | created=0, skipped>0 | PASS (`created=0`, `skipped=1`) |

## Maintenance

| ID | Scenario | Expected | Result |
|---|---|---|---|
| M1 | Tenant raises request on active rental | SUBMITTED + history | PASS |
| M2 | Admin assigns worker | ASSIGNED | PASS |
| M3 | Admin marks in progress then resolved | History length grows | PASS (RESOLVED, history=4) |
| M4 | Manager/admin list scoped | Routes mounted | PASS (list endpoint OK) |
| M5 | File user / wrong access blocked | 403 | PASS for file users via `requireMysqlUser` |

## Run commands

```powershell
cd C:\Users\Gaurav\Pictures\Letwell_Management_Gaur
npm run dev:api
npm run dev:web

# File auth mode
$env:AUTH_FILE_MODE="true"
npm run dev:api

# Stripe webhook forwarding
stripe listen --forward-to localhost:4000/api/payments/webhook
```

Required env names: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `AUTH_FILE_MODE`, `WEB_ORIGIN`, `DATABASE_URL`, `JWT_SECRET`.
