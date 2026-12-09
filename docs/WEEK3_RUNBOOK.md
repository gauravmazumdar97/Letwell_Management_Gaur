# Week 3 runbook

## Environment variables (names only)

| Name | Purpose |
|---|---|
| `DATABASE_URL` | MySQL connection (required unless file mode) |
| `JWT_SECRET` | Access token signing |
| `CORS_ORIGIN` / `WEB_ORIGIN` | Browser origin for CORS and Stripe return URLs |
| `AUTH_FILE_MODE` | `true` enables development file-backed auth |
| `STRIPE_SECRET_KEY` | Stripe test secret |
| `STRIPE_WEBHOOK_SECRET` | From `stripe listen` |

## PowerShell · MySQL mode (default)

```powershell
cd C:\Users\Gaurav\Pictures\Letwell_Management_Gaur
npm run db:migrate -w @letwell/api
npm run dev:api
# second terminal
npm run dev:web
```

Webhook forwarding:

```powershell
stripe listen --forward-to localhost:4000/api/payments/webhook
```

Put the printed `whsec_...` into `STRIPE_WEBHOOK_SECRET`.

## PowerShell · file auth with MySQL stopped

```powershell
cd C:\Users\Gaurav\Pictures\Letwell_Management_Gaur
$env:AUTH_FILE_MODE="true"
# DATABASE_URL may stay set; Prisma is not required for register/login/me
npm run dev:api
```

Accounts file (gitignored): `apps/api/data/demo-accounts.json`

## Demo paths

1. File mode: register tenant -> sign in again after API restart -> open invoices and see MySQL-required message.
2. MySQL mode: approve a booking invoice -> tenant Checkout -> webhook settles once -> earnings update.
3. Admin: `POST /api/invoices/reminders/overdue` twice -> one reminder per invoice.
4. Tenant raises maintenance -> admin assigns worker -> in progress -> resolved.

## Week 4 handoff

- Switch final demo to MySQL-backed registration (leave `AUTH_FILE_MODE` off).
- Finish any Stripe live verification the team could not run without keys.
- EVENT listing seed and remaining dashboard cards as noted in Week 2 closeout.
