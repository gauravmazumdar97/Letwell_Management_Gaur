import { z } from "zod";

export const createMaintenanceSchema = z.object({
  rentalId: z.string().min(1),
  title: z.string().min(3).max(120),
  description: z.string().min(10).max(2000),
  category: z.enum(["PLUMBING", "ELECTRICAL", "HEATING", "APPLIANCE", "STRUCTURAL", "OTHER"]),
  urgency: z.enum(["LOW", "MEDIUM", "HIGH", "EMERGENCY"]).default("MEDIUM"),
});

export const assignMaintenanceSchema = z.object({
  workerId: z.string().min(1),
  note: z.string().max(500).optional(),
});

export const updateMaintenanceStatusSchema = z.object({
  status: z.enum(["IN_PROGRESS", "RESOLVED"]),
  note: z.string().max(500).optional(),
});
