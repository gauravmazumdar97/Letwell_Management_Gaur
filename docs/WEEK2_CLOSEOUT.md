# Week 2 closeout

**Status:** Core booking path COMPLETE  
**Date:** 2026-12-02  
**Full project deadline remains:** end of Week 4

## What was verified

Browser + API checks covered the monthly tenant -> manager -> rental/invoice journey, rejection, overlap protection, idempotent approval, and listing suspension. See `docs/WEEK2_ACCEPTANCE.md` for the filled table and `docs/evidence/week2/` for screenshots.

## Files changed in closeout

- `apps/web/src/components/layout/site-footer.tsx` - MySQL wording
- `apps/web/src/pages/workspace-page.tsx` - live dashboard counts from `/api/me/dashboard`
- `apps/web/src/pages/manager-bookings-page.tsx` - invoice plural fix
- `docs/WEEK2_ACCEPTANCE.md` - actual results
- `docs/evidence/week2/*` - screenshots

## Open items (not blocking Week 2)

| Item | Owner | Due |
|---|---|---|
| Seed an EVENT-priced listing and verify quote UX | Member 1 + 3 | Week 4 |
| Admin active-managers count endpoint | Member 1 | Week 4 |
| Platform fee / income cards (Stripe) | Member 1 + 4 | Week 3-4 |
| Tenant next-invoice amount card | Member 2 | Week 3 |

## Handoff statement

Week 2 core path is complete: real JWT sign-in, booking request with server quote, manager approve/reject, rental + invoices that persist after refresh, overlap and duplicate-approval integrity, and suspension blocking public discovery/new bookings.
