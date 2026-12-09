import { z } from "zod";

export const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  name: z.string().min(2),
  phone: z.string().optional(),
  asTenant: z.boolean().default(true),
  asManager: z.boolean().default(false),
  // Empty string from the form must become undefined; optional() alone does not skip "".
  managerMessage: z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
    z.string().min(10).optional(),
  ),
});

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});
