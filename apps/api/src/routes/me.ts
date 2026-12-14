import { Router } from "express";
import type { AuthedRequest } from "../middleware/auth.js";
import { requireAuth, requireMysqlUser, requireRoles } from "../middleware/auth.js";
import { isFileUserId } from "../lib/file-accounts.js";
import { prisma } from "../lib/prisma.js";

export const meRouter = Router();

meRouter.get("/me/dashboard", requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const user = req.user!;
    if (user.authSource === "file" || isFileUserId(user.id)) {
      res.json({
        user,
        authSource: "file",
        nextActions: [
          "Demo file accounts can sign in offline. Bookings, invoices and maintenance need a MySQL-backed account.",
        ],
        tenant: { bookingCount: 0, rentalCount: 0 },
      });
      return;
    }

    const payload: Record<string, unknown> = {
      user,
      nextActions: [] as string[],
    };

    if (user.roles.includes("TENANT")) {
      const bookingCount = await prisma.booking.count({ where: { tenantId: user.id } });
      const rentalCount = await prisma.rental.count({
        where: { tenantId: user.id, status: "ACTIVE" },
      });
      const candidates = await prisma.invoice.findMany({
        where: {
          rental: { tenantId: user.id },
          status: { in: ["DUE", "PARTIALLY_PAID", "OVERDUE"] },
        },
        orderBy: { dueDate: "asc" },
        take: 20,
        select: {
          id: true,
          status: true,
          dueDate: true,
          amountPence: true,
          amountPaidPence: true,
          rental: { select: { property: { select: { title: true } } } },
        },
      });
      const unpaidInvoice = candidates.find((invoice) => invoice.amountPaidPence < invoice.amountPence) ?? null;
      const outstandingPence = unpaidInvoice
        ? Math.max(0, unpaidInvoice.amountPence - unpaidInvoice.amountPaidPence)
        : 0;

      payload.tenant = {
        bookingCount,
        rentalCount,
        nextInvoice: unpaidInvoice
          ? {
              id: unpaidInvoice.id,
              status: unpaidInvoice.status,
              dueDate: unpaidInvoice.dueDate.toISOString().slice(0, 10),
              amountPence: unpaidInvoice.amountPence,
              outstandingPence,
              propertyTitle: unpaidInvoice.rental.property.title,
            }
          : null,
      };
      (payload.nextActions as string[]).push(
        outstandingPence > 0
          ? "Pay your next invoice"
          : rentalCount > 0
            ? "Review your active rental and invoices"
            : "Browse homes and request a booking",
      );
    }

    if (user.roles.includes("MANAGER")) {
      const propertyCount = await prisma.property.count({ where: { managerId: user.id } });
      const pendingBookings = await prisma.booking.count({
        where: { status: "PENDING", property: { managerId: user.id } },
      });
      payload.manager = { propertyCount, pendingBookings };
      (payload.nextActions as string[]).push(
        pendingBookings > 0
          ? "Review pending booking requests"
          : "Add or submit a property for approval",
      );
    }

    if (user.roles.includes("ADMIN")) {
      const pendingManagers = await prisma.managerApplication.count({
        where: { status: "PENDING" },
      });
      const pendingProperties = await prisma.property.count({
        where: { status: "PENDING_APPROVAL" },
      });
      payload.admin = { pendingManagers, pendingProperties };
      (payload.nextActions as string[]).push(
        "Review manager applications and property submissions",
      );
    }

    res.json(payload);
  } catch (error) {
    next(error);
  }
});

meRouter.get(
  "/admin/overview",
  requireAuth,
  requireMysqlUser,
  requireRoles("ADMIN"),
  async (_req, res, next) => {
    try {
      const [users, properties, pendingManagers, activeManagers, feeAgg] = await Promise.all([
        prisma.user.count(),
        prisma.property.count({ where: { status: "APPROVED" } }),
        prisma.managerApplication.count({ where: { status: "PENDING" } }),
        prisma.userRole.count({ where: { role: "MANAGER" } }),
        prisma.earning.aggregate({ _sum: { feePence: true } }),
      ]);
      res.json({
        users,
        approvedProperties: properties,
        pendingManagers,
        activeManagers,
        platformFeesPence: feeAgg._sum.feePence ?? 0,
      });
    } catch (error) {
      next(error);
    }
  },
);
