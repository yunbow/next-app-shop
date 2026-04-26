import { auth } from "@/lib/auth";
import { getSubscription } from "@/features/subscription/server/subscription-service";
import { SettingsContent } from "@/features/settings/components/SettingsContent";
import type { SubscriptionPlan } from "@/features/subscription/types";

export default async function SettingsPage() {
  const session = await auth();
  let currentPlan: SubscriptionPlan = "free";

  if (session?.user?.id) {
    const subscription = await getSubscription(session.user.id);
    if (subscription) {
      currentPlan = subscription.plan as SubscriptionPlan;
    }
  }

  return <SettingsContent currentPlan={currentPlan} />;
}
