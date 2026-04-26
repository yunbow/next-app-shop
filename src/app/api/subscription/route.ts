import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getSubscription } from "@/features/subscription/server/subscription-service";
import type { SubscriptionPlan } from "@/features/subscription/types";

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "認証が必要です" }, { status: 401 });
    }

    const subscription = await getSubscription(session.user.id);
    const plan: SubscriptionPlan = (subscription?.plan as SubscriptionPlan) ?? "free";
    return NextResponse.json({ plan });
  } catch {
    return NextResponse.json(
      { error: "サブスクリプション情報の取得に失敗しました" },
      { status: 500 },
    );
  }
}
