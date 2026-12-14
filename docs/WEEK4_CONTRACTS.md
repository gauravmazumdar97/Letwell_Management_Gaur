# Week 4 contracts (final handover)

Final auth mode is **MySQL**. Leave `AUTH_FILE_MODE` unset or `false` for demos and assessment.

Money remains integer pence. Currency defaults to `GBP`.

## Auth

| Method | Path | Notes |
|---|---|---|
| POST | `/api/auth/register` | Tenant-only accounts are APPROVED immediately. Manager applications stay PENDING until admin approval. |
| POST | `/api/auth/login` | JWT + user + granted roles |
| GET | `/api/auth/me` | Reloads status and roles from MySQL |
| - | Sign-out | Client clears stored JWT (`letwell_token`) |

File-mode accounts are development-only. With `AUTH_FILE_MODE=false`, file JWTs cannot use MySQL-backed booking, payment or maintenance routes.

## Categories and manager listings

| Method | Path | Notes |
|---|---|---|
| GET | `/api/categories` | Active categories for create forms |
| GET | `/api/manager/properties` | Manager portfolio (admin sees all) |
| POST | `/api/manager/properties` | Create DRAFT or PENDING_APPROVAL listing with photos |
| POST | `/api/manager/properties/:id/images` | Attach more photos (`/images/...` or http(s) URL) |
| POST | `/api/manager/properties/:id/submit` | DRAFT/REJECTED → PENDING_APPROVAL |
| POST | `/api/admin/properties/:id/approve\|reject\|suspend` | Admin moderation |

## Bookings, payments, maintenance

Unchanged from Week 2/3 contracts:

- `docs/WEEK2_BOOKING_CONTRACTS.md`
- `docs/WEEK3_CONTRACTS.md`

Week 4 addition for payments: `GET /api/payments/checkout-status` may retrieve the Stripe session and settle once when `payment_status=paid` (supports local demos without `stripe listen`). Webhook settlement remains preferred when the CLI is available.
