import { z } from "zod";

export const createBookingSchema = z.object({
  propertyId: z.string().min(1),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "startDate must be YYYY-MM-DD"),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "endDate must be YYYY-MM-DD"),
  message: z.string().max(1000).optional(),
});

export const decideBookingSchema = z.object({
  decisionNote: z.string().max(1000).optional(),
});
