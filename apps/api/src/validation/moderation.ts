import { z } from "zod";

export const decideApplicationSchema = z.object({
  decisionNote: z.string().max(1000).optional(),
});

export const decidePropertySchema = z.object({
  reason: z.string().max(1000).optional(),
});
