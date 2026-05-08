import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { env } from "@/lib/config/env";
import { createStripeClient } from "@/lib/stripe";
import { logger } from "@/lib/logger";
import {
  upsertSubscriptionByCustomerId,
  cancelSubscriptionInDb,
} from "@/features/subscription/server/subscription-service";
import type { SubscriptionPlan } from "@/features/subscription/types";

function resolvePlan(priceId: string): SubscriptionPlan {
  if (priceId && priceId === env.STRIPE_PRICE_ID_PREMIUM) return "premium";
  if (priceId && priceId === env.STRIPE_PRICE_ID_BASIC) return "basic";
  return "basic";
}

// Stripe API v2024-12-18.acacia removed current_period_end from Subscription.
// Use latest_invoice.period_end to get the billing period end date instead.
async function getPeriodEnd(stripe: Stripe, subscriptionId: string): Promise<Date | null> {
  const sub = await stripe.subscriptions.retrieve(subscriptionId, {
    expand: ["latest_invoice"],
  });
  const invoice = sub.latest_invoice;
  if (invoice && typeof invoice === "object" && "period_end" in invoice) {
    return new Date((invoice as Stripe.Invoice).period_end * 1000);
  }
  return null;
}

export async function POST(request: NextRequest) {
  if (!env.STRIPE_SECRET_KEY || !env.STRIPE_WEBHOOK_SECRET) {
    return NextResponse.json({ error: "Stripe is not configured" }, { status: 503 });
  }
  const stripe = createStripeClient();

  const body = await request.text();
  const sig = request.headers.get("stripe-signature");
  if (!sig) {
    return NextResponse.json({ error: "Missing stripe-signature header" }, { status: 400 });
  }

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, sig, env.STRIPE_WEBHOOK_SECRET);
  } catch (err) {
    logger.warn({ err }, "Stripe webhook signature verification failed");
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        if (session.mode !== "subscription" || !session.subscription || !session.customer) break;

        const subscriptionId =
          typeof session.subscription === "string" ? session.subscription : session.subscription.id;
        const customerId =
          typeof session.customer === "string" ? session.customer : session.customer.id;

        const sub = await stripe.subscriptions.retrieve(subscriptionId, {
          expand: ["latest_invoice", "items.data.price"],
        });
        const priceId = sub.items.data[0]?.price.id ?? "";
        const plan = resolvePlan(priceId);
        const invoice = sub.latest_invoice;
        const periodEnd =
          invoice && typeof invoice === "object" && "period_end" in invoice
            ? new Date((invoice as Stripe.Invoice).period_end * 1000)
            : null;

        await upsertSubscriptionByCustomerId(customerId, {
          plan,
          status: sub.status,
          stripeSubscriptionId: sub.id,
          stripePriceId: priceId,
          currentPeriodEnd: periodEnd ?? new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
          cancelAtPeriodEnd: sub.cancel_at_period_end,
        });
        logger.info({ customerId, plan }, "Subscription created via checkout");
        break;
      }

      case "customer.subscription.updated": {
        const subEvent = event.data.object as Stripe.Subscription;
        const customerId =
          typeof subEvent.customer === "string" ? subEvent.customer : subEvent.customer.id;
        const priceId = subEvent.items.data[0]?.price.id ?? "";
        const plan = resolvePlan(priceId);

        const periodEnd = await getPeriodEnd(stripe, subEvent.id);

        await upsertSubscriptionByCustomerId(customerId, {
          plan,
          status: subEvent.status,
          stripeSubscriptionId: subEvent.id,
          stripePriceId: priceId,
          currentPeriodEnd: periodEnd ?? new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
          cancelAtPeriodEnd: subEvent.cancel_at_period_end,
        });
        logger.info({ customerId, plan, status: subEvent.status }, "Subscription updated");
        break;
      }

      case "customer.subscription.deleted": {
        const sub = event.data.object as Stripe.Subscription;
        await cancelSubscriptionInDb(sub.id);
        logger.info({ subscriptionId: sub.id }, "Subscription deleted");
        break;
      }

      case "invoice.payment_failed": {
        const invoice = event.data.object as Stripe.Invoice;
        const customerId =
          typeof invoice.customer === "string" ? invoice.customer : invoice.customer?.id;
        if (!customerId) break;

        // In Stripe API v2024-12-18+, subscription is in invoice.parent.subscription_details.subscription
        const subscriptionRef =
          invoice.parent?.subscription_details?.subscription;
        if (!subscriptionRef) break;

        const subscriptionId =
          typeof subscriptionRef === "string" ? subscriptionRef : subscriptionRef.id;

        const sub = await stripe.subscriptions.retrieve(subscriptionId);
        const priceId = sub.items.data[0]?.price.id ?? "";
        const plan = resolvePlan(priceId);
        const periodEnd = new Date(invoice.period_end * 1000);

        await upsertSubscriptionByCustomerId(customerId, {
          plan,
          status: "past_due",
          stripeSubscriptionId: sub.id,
          stripePriceId: priceId,
          currentPeriodEnd: periodEnd,
          cancelAtPeriodEnd: sub.cancel_at_period_end,
        });
        logger.warn({ customerId }, "Invoice payment failed");
        break;
      }

      default:
        break;
    }
  } catch (error) {
    logger.error({ err: error, eventType: event.type }, "Webhook handler error");
    return NextResponse.json({ error: "Webhook handler failed" }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}
