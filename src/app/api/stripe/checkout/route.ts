import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { env } from "@/lib/config/env";
import { createStripeClient } from "@/lib/stripe";
import { logger } from "@/lib/logger";
import { withRequestContext, setRequestUserId } from "@/lib/request-context";
import { setStripeCustomerId, getOrCreateFreeSubscription } from "@/features/subscription/server/subscription-service";
import { z } from "zod";

const BodySchema = z.object({
  priceId: z.string().min(1),
});

export async function POST(request: NextRequest) {
  return withRequestContext(async () => {
    if (!env.STRIPE_SECRET_KEY) {
      return NextResponse.json({ error: "Stripe is not configured" }, { status: 503 });
    }
    const stripe = createStripeClient();

    try {
      const session = await auth();
      if (!session?.user?.id || !session.user.email) {
        return NextResponse.json({ error: "認証が必要です" }, { status: 401 });
      }
      setRequestUserId(session.user.id);

      const body = await request.json();
      const parsed = BodySchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: "priceId が不正です" }, { status: 400 });
      }
      const { priceId } = parsed.data;

      const subscription = await getOrCreateFreeSubscription(session.user.id);

      let customerId = subscription.stripeCustomerId ?? undefined;
      if (!customerId) {
        const customer = await stripe.customers.create({
          email: session.user.email,
          metadata: { userId: session.user.id },
        });
        customerId = customer.id;
        await setStripeCustomerId(session.user.id, customerId);
      }

      const checkoutSession = await stripe.checkout.sessions.create({
        customer: customerId,
        mode: "subscription",
        payment_method_types: ["card"],
        line_items: [{ price: priceId, quantity: 1 }],
        success_url: `${env.NEXT_PUBLIC_APP_URL}/settings/billing?success=1`,
        cancel_url: `${env.NEXT_PUBLIC_APP_URL}/settings/billing?canceled=1`,
        metadata: { userId: session.user.id },
      });

      return NextResponse.json({ url: checkoutSession.url });
    } catch (error) {
      logger.error({ err: error }, "Stripe checkout session creation failed");
      return NextResponse.json({ error: "決済セッションの作成に失敗しました" }, { status: 500 });
    }
  });
}
