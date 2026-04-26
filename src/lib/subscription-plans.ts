export type SubscriptionPlan = "free" | "basic" | "premium";

export const SUBSCRIPTION_POINT_MULTIPLIER: Record<SubscriptionPlan, number> = {
  free: 1.0,
  basic: 2.0,
  premium: 3.0,
};

export const WISHLIST_LIMIT: Record<SubscriptionPlan, number> = {
  free: 10,
  basic: 30,
  premium: Number.MAX_SAFE_INTEGER,
};
