# Letwell

Professional rental property management platform for fictional UK lettings.

**Active stack:** Express 5 API + Prisma/MySQL + Vite React frontend.  
**Archived prototype:** `archive/nextjs-sqlite-letwell/` (earlier Next.js + SQLite Week 1).

Read `docs/REPOSITORY_ASSESSMENT.md` for the verified inventory of what existed before the Express migration.

## Requirements

- Node.js 20+
- npm 10+
- MySQL 8+ (local) - Windows service name is often `MySQL80`
- Stripe CLI (Week 3+ for webhooks)

## PowerShell setup

### 1. Start MySQL and create the database

If MySQL is already installed:

```powershell
Start-Service MySQL80
```

Create the database (adjust the mysql path and root password to match your install):

```powershell
& "C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe" -u root -p -e "CREATE DATABASE IF NOT EXISTS letwell CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
```

If MySQL is not installed:

```powershell
winget install Oracle.MySQL --accept-package-agreements --accept-source-agreements
```

### 2. Configure environment

```powershell
Copy-Item apps\api\.env.example apps\api\.env
```

Edit `apps\api\.env` and set your MySQL password in `DATABASE_URL`, for example:

```text
DATABASE_URL=mysql://root:YOUR_PASSWORD@localhost:3306/letwell
```

Required API variables:

| Name | Purpose |
|---|---|
| `DATABASE_URL` | MySQL connection string |
| `JWT_SECRET` | Signing secret for access tokens |
| `PORT` | API port (default `4000`) |
| `CORS_ORIGIN` | Frontend origin (default `http://localhost:5173`) |

### 3. Install, migrate, seed, run

```powershell
npm install
npm run db:migrate -w @letwell/api
npm run db:seed -w @letwell/api
npm run dev:api
```

In a second terminal:

```powershell
npm run dev:web
```

Local URLs:

- Web: http://localhost:5173
- API health: http://localhost:4000/api/health

### Destructive database reset

```powershell
npm run db:reset -w @letwell/api
```

Deletes and recreates schema data via Prisma migrate reset, then seeds.

### Stripe test payments (Week 4)

1. Add `STRIPE_SECRET_KEY=sk_test_...` to `apps\api\.env`.
2. Restart the API.
3. Optional webhook forwarding (preferred when the Stripe CLI is installed):

```powershell
stripe listen --forward-to localhost:4000/api/payments/webhook
```

Put the printed `whsec_...` value into `STRIPE_WEBHOOK_SECRET`.

If the CLI is unavailable, the tenant return page polls `GET /api/payments/checkout-status`, which retrieves the Checkout session and settles a paid session once.

Leave `AUTH_FILE_MODE` unset or `false` for the assessed demo. File-backed accounts are development-only.

## Seeded accounts

Shared password: `Password123!`

| Email | Roles | Status |
|---|---|---|
| `admin@letwell.test` | ADMIN | Approved |
| `manager.north@letwell.test` | MANAGER | Approved |
| `tenant.active@letwell.test` | TENANT | Approved |
| `dual@letwell.test` | TENANT + MANAGER | Approved |
| `manager.pending@letwell.test` | (none yet) | Pending manager application |
| `tenant.pending@letwell.test` | TENANT | Pending |
| `tenant.suspended@letwell.test` | TENANT | Suspended |

Seed also includes an **EVENT** listing (Richmond), one **DRAFT** listing, one **PENDING_APPROVAL** listing, a Clerkenwell rental with an **OVERDUE** invoice, and further DUE invoices for Checkout demos.

## Core API surface (Week 4)

| Method | Path | Notes |
|---|---|---|
| GET | `/api/health` | DB connectivity + `authFileMode` |
| POST | `/api/auth/register` | Tenant and/or manager application |
| POST | `/api/auth/login` | Returns JWT + user + granted roles |
| GET | `/api/auth/me` | Current user (any status) |
| GET | `/api/me/dashboard` | Role-scoped counts + tenant next invoice |
| GET | `/api/categories` | Active listing categories |
| GET | `/api/properties` | Public approved listings |
| GET/POST | `/api/manager/properties` | Manager portfolio / create listing |
| POST | `/api/manager/properties/:id/submit` | Submit draft for approval |
| POST | `/api/bookings` · approve/reject | Booking lifecycle |
| GET/POST | `/api/invoices` · checkout | Tenant invoices + Stripe Checkout |
| POST | `/api/payments/webhook` | Stripe signature + idempotent settle |
| GET | `/api/earnings` | Gross / fee / net |
| POST | `/api/maintenance` · assign/status | Repair workflow |

Example login:

```powershell
Invoke-RestMethod -Method Post -Uri http://localhost:4000/api/auth/login -ContentType "application/json" -Body '{"email":"admin@letwell.test","password":"Password123!"}'
```

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev:api` | API on :4000 |
| `npm run dev:web` | Web on :5173 |
| `npm run db:migrate` | Prisma migrate |
| `npm run db:seed` | Seed demo data |
| `npm run db:reset` | Destructive reset |
| `npm run typecheck` | Typecheck API + web |
| `npm run lint` | Same as typecheck for this repo |
| `npm run test` | API unit checks |
| `npm run build` | Build API + web |

## Documentation

- `docs/WEEK4_ACCEPTANCE.md` - final acceptance matrix
- `docs/WEEK4_DEMO_SCRIPT.md` - teammate rehearsal script
- `docs/WEEK4_CONTRACTS.md` - Week 4 API notes
- `docs/FOUR_MEMBERS_IMPLEMENTATION.md` - role ownership
- `docs/BUILD_PLAN.md` - six-week plan
- `docs/ARCHITECTURE.md` - ER and auth notes
- `apps/web/public/images/USAGE.md` - asset rights

## Known limitations

- MySQL must be running and `DATABASE_URL` must use the correct root password before migrate/seed succeed.
- Live Stripe Checkout needs a test secret key. Without it, payment scenarios stay open in `docs/WEEK4_ACCEPTANCE.md`.
- Listing photos for the assessed demo use local `/images/properties/...` paths (Cloudinary env vars are optional and unused by default).
- OpenAPI/Swagger UI is not shipped; contracts live in `docs/WEEK*_CONTRACTS.md`.
- The archived Next.js app is reference-only and is not the active runtime.
