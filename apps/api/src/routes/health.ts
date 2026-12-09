import { Router } from "express";
import { env } from "../config.js";
import { prisma } from "../lib/prisma.js";

export const healthRouter = Router();

healthRouter.get("/health", async (_req, res) => {
  let database: "up" | "down" = "down";
  try {
    await prisma.$queryRaw`SELECT 1`;
    database = "up";
  } catch {
    database = "down";
  }

  const payload = {
    ok: database === "up" || env.AUTH_FILE_MODE,
    service: "letwell-api",
    database,
    authFileMode: env.AUTH_FILE_MODE,
  };

  res.status(payload.ok ? 200 : 503).json(payload);
});
