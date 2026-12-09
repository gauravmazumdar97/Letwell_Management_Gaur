import express from "express";
import cors from "cors";
import helmet from "helmet";
import { env } from "./config.js";
import { errorHandler } from "./middleware/error-handler.js";
import { healthRouter } from "./routes/health.js";
import { authRouter } from "./routes/auth.js";
import { propertiesRouter } from "./routes/properties.js";
import { meRouter } from "./routes/me.js";
import { bookingsRouter } from "./routes/bookings.js";
import { moderationRouter } from "./routes/moderation.js";
import { paymentsRouter, stripeWebhookHandler } from "./routes/payments.js";
import { maintenanceRouter } from "./routes/maintenance.js";

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: env.CORS_ORIGIN.split(",").map((s) => s.trim()),
      credentials: true,
    }),
  );

  // Stripe needs the raw body for signature verification.
  app.post(
    "/api/payments/webhook",
    express.raw({ type: "application/json" }),
    stripeWebhookHandler,
  );

  app.use(express.json({ limit: "1mb" }));

  app.use("/api", healthRouter);
  app.use("/api", authRouter);
  app.use("/api", propertiesRouter);
  app.use("/api", meRouter);
  app.use("/api", bookingsRouter);
  app.use("/api", moderationRouter);
  app.use("/api", paymentsRouter);
  app.use("/api", maintenanceRouter);

  app.use(errorHandler);
  return app;
}
