import Stripe from "stripe";
import { env } from "../config.js";
import { HttpError } from "./errors.js";

let stripeClient: Stripe | null = null;

export function getStripe(): Stripe {
  if (!env.STRIPE_SECRET_KEY) {
    throw new HttpError(
      503,
      "Stripe is not configured. Set STRIPE_SECRET_KEY in apps/api/.env",
    );
  }
  if (!stripeClient) {
    stripeClient = new Stripe(env.STRIPE_SECRET_KEY);
  }
  return stripeClient;
}
