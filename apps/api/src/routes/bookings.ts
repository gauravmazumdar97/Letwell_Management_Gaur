import { Router } from "express";
import type { AuthedRequest } from "../middleware/auth.js";
import { requireAuth, requireMysqlUser, requireRoles } from "../middleware/auth.js";
import { routeParam } from "../lib/params.js";
import {
  approveBooking,
  createBooking,
  getBookingForUser,
  getRentalForUser,
  listBookingsForUser,
  listRentalsForUser,
  previewBookingQuote,
  rejectBooking,
} from "../services/booking-service.js";
import { createBookingSchema, decideBookingSchema } from "../validation/bookings.js";
import { z } from "zod";

export const bookingsRouter = Router();

const previewSchema = z.object({
  propertyId: z.string().min(1),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

bookingsRouter.post("/bookings/quote", async (req, res, next) => {
  try {
    const body = previewSchema.parse(req.body);
    const quote = await previewBookingQuote(body);
    res.json(quote);
  } catch (error) {
    next(error);
  }
});

bookingsRouter.post(
  "/bookings",
  requireAuth,
  requireMysqlUser,
  requireRoles("TENANT"),
  async (req: AuthedRequest, res, next) => {
    try {
      const body = createBookingSchema.parse(req.body);
      const result = await createBooking(req.user!, body);
      res.status(201).json(result);
    } catch (error) {
      next(error);
    }
  },
);

bookingsRouter.get("/bookings", requireAuth, requireMysqlUser, async (req: AuthedRequest, res, next) => {
  try {
    const scope = typeof req.query.scope === "string" ? req.query.scope : undefined;
    const result = await listBookingsForUser(req.user!, { scope });
    res.json(result);
  } catch (error) {
    next(error);
  }
});

bookingsRouter.get("/bookings/:id", requireAuth, requireMysqlUser, async (req: AuthedRequest, res, next) => {
  try {
    const result = await getBookingForUser(req.user!, routeParam(req.params.id));
    res.json(result);
  } catch (error) {
    next(error);
  }
});

bookingsRouter.post(
  "/bookings/:id/approve",
  requireAuth,
  requireMysqlUser,
  requireRoles("MANAGER", "ADMIN"),
  async (req: AuthedRequest, res, next) => {
    try {
      const body = decideBookingSchema.parse(req.body ?? {});
      const result = await approveBooking(req.user!, routeParam(req.params.id), body);
      res.json(result);
    } catch (error) {
      next(error);
    }
  },
);

bookingsRouter.post(
  "/bookings/:id/reject",
  requireAuth,
  requireMysqlUser,
  requireRoles("MANAGER", "ADMIN"),
  async (req: AuthedRequest, res, next) => {
    try {
      const body = decideBookingSchema.parse(req.body ?? {});
      const result = await rejectBooking(req.user!, routeParam(req.params.id), body);
      res.json(result);
    } catch (error) {
      next(error);
    }
  },
);

bookingsRouter.get("/rentals", requireAuth, requireMysqlUser, async (req: AuthedRequest, res, next) => {
  try {
    const result = await listRentalsForUser(req.user!);
    res.json(result);
  } catch (error) {
    next(error);
  }
});

bookingsRouter.get("/rentals/:id", requireAuth, requireMysqlUser, async (req: AuthedRequest, res, next) => {
  try {
    const result = await getRentalForUser(req.user!, routeParam(req.params.id));
    res.json(result);
  } catch (error) {
    next(error);
  }
});
