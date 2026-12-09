import { config as loadEnv } from "dotenv";
import { z } from "zod";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
loadEnv({ path: path.resolve(here, "../.env") });
loadEnv({ path: path.resolve(here, "../../../.env") });

const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    PORT: z.coerce.number().default(4000),
    DATABASE_URL: z.string().optional(),
    JWT_SECRET: z.string().min(16),
    CORS_ORIGIN: z.string().default("http://localhost:5173"),
    WEB_ORIGIN: z.string().default("http://localhost:5173"),
    PLATFORM_NAME: z.string().default("Letwell"),
    AUTH_FILE_MODE: z
      .enum(["true", "false"])
      .default("false")
      .transform((value) => value === "true"),
    STRIPE_SECRET_KEY: z.string().optional(),
    STRIPE_WEBHOOK_SECRET: z.string().optional(),
  })
  .superRefine((value, ctx) => {
    if (value.AUTH_FILE_MODE && value.NODE_ENV === "production") {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "AUTH_FILE_MODE is development-only and cannot be enabled in production",
        path: ["AUTH_FILE_MODE"],
      });
    }
    if (!value.AUTH_FILE_MODE && !value.DATABASE_URL) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "DATABASE_URL is required unless AUTH_FILE_MODE=true",
        path: ["DATABASE_URL"],
      });
    }
  });

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  console.error("Invalid API environment:", parsed.error.flatten().fieldErrors);
  throw new Error("API environment validation failed");
}

export const env = parsed.data;
