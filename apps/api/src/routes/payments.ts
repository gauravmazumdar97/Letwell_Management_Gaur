import { Router } from "express";
import type { AuthedRequest } from "../middleware/auth.js";
import { requireAuth, requireMysqlUser, requireRoles } from "../middleware/auth.js";
import { routeParam } from "../lib/params.js";
import {
  cancelOpenCheckout,
  createCheckoutSession,
  createOverdueInvoiceReminders,
  getCheckoutStatus,
  getInvoiceForUser,
  handleStripeWebhook,
  listEarnings,
  listInvoicesForUser,
  listNotifications,
} from "../services/payment-service.js";
import { checkoutSchema } from "../validation/payments.js";

export const paymentsRouter = Router();

paymentsRouter.get(
  "/invoices",
  requireAuth,
  requireMysqlUser,
  async (req: AuthedRequest, res, next) => {
    try {
      const result = await listInvoicesForUser(req.user!);
      res.json(result);
    } catch (error) {
      next(error);
    }
  },
);

paymentsRouter.get(
  "/invoices/:id",
  requireAuth,
  requireMysqlUser,
  async (req: AuthedRequest, res, next) => {
    try {
      const result = await getInvoiceForUser(req.user!, routeParam(req.params.id));
      res.json(result);
    } catch (error) {
      next(error);
    }
  },
);

paymentsRouter.post(
  "/invoices/:id/checkout",
  requireAuth,
  requireMysqlUser,
  requireRoles("TENANT"),
  async (req: AuthedRequest, res, next) => {
    try {
      const body = checkoutSchema.parse(req.body ?? {});
      const result = await createCheckoutSession(req.user!, routeParam(req.params.id), body);
      res.status(201).json(result);
    } catch (error) {
      next(error);
    }
  },
);

paymentsRouter.get(
  "/payments/checkout-status",
  requireAuth,
  requireMysqlUser,
  async (req: AuthedRequest, res, next) => {
    try {
      const sessionId = String(req.query.session_id ?? "");
      if (!sessionId) {
        res.status(400).json({ error: "session_id is required" });
        return;
      }
      const result = await getCheckoutStatus(req.user!, sessionId);
      res.json(result);
    } catch (error) {
      next(error);
    }
  },
);

paymentsRouter.post(
  "/payments/checkout-cancel",
  requireAuth,
  requireMysqlUser,
  async (req: AuthedRequest, res, next) => {
    try {
      const sessionId = String(req.body?.sessionId ?? req.query.session_id ?? "");
      if (!sessionId) {
        res.status(400).json({ error: "sessionId is required" });
        return;
      }
      const result = await cancelOpenCheckout(req.user!, sessionId);
      res.json(result);
    } catch (error) {
      next(error);
    }
  },
);

paymentsRouter.get(
  "/earnings",
  requireAuth,
  requireMysqlUser,
  requireRoles("MANAGER", "ADMIN"),
  async (req: AuthedRequest, res, next) => {
    try {
      const result = await listEarnings(req.user!);
      res.json(result);
    } catch (error) {
      next(error);
    }
  },
);

paymentsRouter.post(
  "/invoices/reminders/overdue",
  requireAuth,
  requireMysqlUser,
  requireRoles("ADMIN"),
  async (req: AuthedRequest, res, next) => {
    try {
      const result = await createOverdueInvoiceReminders(req.user!);
      res.json(result);
    } catch (error) {
      next(error);
    }
  },
);

paymentsRouter.get(
  "/notifications",
  requireAuth,
  requireMysqlUser,
  async (req: AuthedRequest, res, next) => {
    try {
      const result = await listNotifications(req.user!);
      res.json(result);
    } catch (error) {
      next(error);
    }
  },
);

export async function stripeWebhookHandler(
  req: import("express").Request,
  res: import("express").Response,
  next: import("express").NextFunction,
) {
  try {
    const signature = req.headers["stripe-signature"];
    const rawBody = req.body;
    if (!Buffer.isBuffer(rawBody)) {
      res.status(400).json({ error: "Webhook requires raw body" });
      return;
    }
    const result = await handleStripeWebhook(
      rawBody,
      typeof signature === "string" ? signature : undefined,
    );
    res.json(result);
  } catch (error) {
    next(error);
  }
}
