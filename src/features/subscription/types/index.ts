import type { SubscriptionPlan } from "@/lib/subscription-plans";
export type { SubscriptionPlan };
export type SubscriptionStatus =
  | "active"
  | "canceled"
  | "past_due"
  | "incomplete"
  | "trialing";

export interface SubscriptionData {
  id: string;
  plan: SubscriptionPlan;
  status: SubscriptionStatus;
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
  currentPeriodEnd: Date | null;
  cancelAtPeriodEnd: boolean;
}

export interface PlanConfig {
  id: SubscriptionPlan;
  name: string;
  price: number;
  priceLabel: string;
  description: string;
  features: string[];
  stripePriceId?: string;
}
