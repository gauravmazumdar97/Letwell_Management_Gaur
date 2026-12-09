import { PrismaClient } from "@prisma/client";
import { env } from "../config.js";
import { HttpError } from "./errors.js";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createPrismaClient(): PrismaClient {
  if (!env.DATABASE_URL && !env.AUTH_FILE_MODE) {
    throw new Error("DATABASE_URL is required when AUTH_FILE_MODE is disabled");
  }
  return new PrismaClient({
    datasources: env.DATABASE_URL
      ? { db: { url: env.DATABASE_URL } }
      : undefined,
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });
}

export const prisma =
  globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

/** Fail fast with a clear message when MySQL work is attempted offline. */
export async function assertMysqlAvailable(): Promise<void> {
  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch {
    throw new HttpError(
      503,
      env.AUTH_FILE_MODE
        ? "MySQL is unavailable. File-mode accounts can only register and sign in. Start MySQL and disable AUTH_FILE_MODE for bookings, invoices and maintenance."
        : "MySQL connection failed. Check DATABASE_URL and that the database service is running.",
    );
  }
}
