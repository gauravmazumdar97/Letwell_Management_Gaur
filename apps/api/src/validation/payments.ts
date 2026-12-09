import { z } from "zod";

export const checkoutSchema = z.object({
  mode: z.enum(["full", "instalment"]).default("full"),
  instalmentPence: z.number().int().positive().optional(),
});
