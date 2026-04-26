import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { env } from "@/lib/config/env";
import { createStripeClient } from "@/lib/stripe";
import { logger } from "@/lib/logger";
import { withRequestContext, setRequestUserId } from "@/lib/request-context";
import { getSubscription } from "@/features/subscription/server/subscription-service";

export async function POST() {
  return withRequestContext(async () => {
    if (!env.STRIPE_SECRET_KEY) {
      return NextResponse.json({ error: "Stripe is not configured" }, { status: 503 });
    }
    const stripe = createStripeClient();

    try {
      const session = await auth();
      if (!session?.user?.id) {
        return NextResponse.json({ error: "認証が必要です" }, { status: 401 });
      }
      setRequestUserId(session.user.id);

      const subscription = await getSubscription(session.user.id);
      if (!subscription?.stripeCustomerId) {
        return NextResponse.json({ error: "サブスクリプションが見つかりません" }, { status: 404 });
      }

      const portalSession = await stripe.billingPortal.sessions.create({
        customer: subscription.stripeCustomerId,
        return_url: `${env.NEXT_PUBLIC_APP_URL}/settings/billing`,
      });

      return NextResponse.json({ url: portalSession.url });
    } catch (error) {
      logger.error({ err: error }, "Stripe portal session creation failed");
      return NextResponse.json({ error: "ポータルセッションの作成に失敗しました" }, { status: 500 });
    }
  });
}
