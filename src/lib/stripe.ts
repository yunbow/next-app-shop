import "server-only";
import Stripe from "stripe";
import { env } from "@/lib/config/env";

/**
 * Stripeクライアントを生成する。
 * STRIPE_API_BASE_URL が設定されている場合（stripe-mock など）はそのホストへ向ける。
 * 本番では未設定のまま stripe.com に接続する。
 */
export function createStripeClient(): Stripe {
  if (!env.STRIPE_SECRET_KEY) {
    throw new Error("STRIPE_SECRET_KEY is not configured");
  }
  if (!env.STRIPE_API_BASE_URL) {
    return new Stripe(env.STRIPE_SECRET_KEY);
  }
  const url = new URL(env.STRIPE_API_BASE_URL);
  return new Stripe(env.STRIPE_SECRET_KEY, {
    host: url.hostname,
    port: url.port ? Number(url.port) : url.protocol === "https:" ? 443 : 80,
    protocol: url.protocol.replace(":", "") as "http" | "https",
  });
}
