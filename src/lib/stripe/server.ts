import Stripe from "stripe";

// Stripe SDK client (server only).
// Created lazily so `next build` does not require env vars.
export function getStripeClient() {
  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey) {
    throw new Error("Missing STRIPE_SECRET_KEY env var");
  }
  return new Stripe(secretKey);
}

