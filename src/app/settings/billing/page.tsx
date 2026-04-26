import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { env } from "@/lib/config/env";
import { getOrCreateFreeSubscription } from "@/features/subscription/server/subscription-service";
import { BillingContent } from "@/features/subscription/components/BillingContent";

export default async function BillingPage() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }

  const subscription = await getOrCreateFreeSubscription(session.user.id);
  const stripeEnabled = !!(env.STRIPE_SECRET_KEY && env.STRIPE_PRICE_ID_BASIC && env.STRIPE_PRICE_ID_PREMIUM);

  return (
    <div className="container max-w-3xl py-6">
      <BillingContent
        subscription={subscription}
        stripePriceIdBasic={env.STRIPE_PRICE_ID_BASIC}
        stripePriceIdPremium={env.STRIPE_PRICE_ID_PREMIUM}
        stripeEnabled={stripeEnabled}
      />
    </div>
  );
}
