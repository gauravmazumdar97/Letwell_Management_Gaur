# Week 2 booking and invoice contracts

Publish early for frontend integration. All money values are integer pence. Dates are `YYYY-MM-DD` (UTC day).

## Auth

Use `Authorization: Bearer <jwt>` from `POST /api/auth/login`.  
Optional workspace header: `X-Letwell-Role: TENANT | MANAGER | ADMIN`.

## Pricing rules

| Unit | Quote | Invoice schedule on approval |
|---|---|---|
| `MONTHLY` | `pricePence * months` in `[start, end)` | One invoice per month |
| `DAILY` | `pricePence * days` in `[start, end)` | Single invoice for stay total |
| `NIGHTLY` | `pricePence * nights` in `[start, end)` | Single invoice for stay total |
| `EVENT` | Flat `pricePence` | Single invoice |

`endDate` must be after `startDate`. Server calculates the quote; clients must not trust a browser-side total.

## Endpoints

### `POST /api/bookings/quote`

Public preview (approved listings only).

```json
{ "propertyId": "...", "startDate": "2026-01-01", "endDate": "2026-04-01" }
```

### `POST /api/bookings` (tenant, approved)

```json
{
  "propertyId": "...",
  "startDate": "2026-01-01",
  "endDate": "2026-04-01",
  "message": "optional"
}
```

Returns `{ booking, quote }`. Status starts as `PENDING`.

### `GET /api/bookings?scope=tenant|manager`

Tenant: own bookings. Manager: bookings for owned properties.

### `GET /api/bookings/:id`

Tenant owner, property manager, or admin.

### `POST /api/bookings/:id/approve` (owning manager or admin)

Idempotent: repeating approval returns the same rental and invoice schedule (`created: false`).

Creates in one transaction: booking `APPROVED` + `Rental` + invoices.

### `POST /api/bookings/:id/reject` (owning manager or admin)

Pending only.

### `GET /api/rentals` / `GET /api/rentals/:id`

Includes invoices.

## Moderation (Week 2 support)

- `GET /api/manager/properties`
- `POST /api/manager/properties/:id/submit`
- `GET /api/admin/manager-applications`
- `POST /api/admin/manager-applications/:id/approve|reject`
- `POST /api/admin/properties/:id/approve|reject|suspend`

Suspended listings leave public discovery (`GET /api/properties`) and cannot accept new bookings.
