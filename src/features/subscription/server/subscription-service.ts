import "server-only";
import { prisma } from "@/lib/prisma";
import type { SubscriptionData } from "../types";

export async function getSubscription(userId: string): Promise<SubscriptionData | null> {
  const sub = await prisma.subscription.findUnique({
    where: { userId },
    select: {
      id: true,
      plan: true,
      status: true,
      stripeCustomerId: true,
      stripeSubscriptionId: true,
      currentPeriodEnd: true,
      cancelAtPeriodEnd: true,
    },
  });
  if (!sub) return null;
  return sub as SubscriptionData;
}

export async function getOrCreateFreeSubscription(userId: string): Promise<SubscriptionData> {
  const existing = await getSubscription(userId);
  if (existing) return existing;

  const created = await prisma.subscription.create({
    data: { userId, plan: "free", status: "active" },
    select: {
      id: true,
      plan: true,
      status: true,
      stripeCustomerId: true,
      stripeSubscriptionId: true,
      currentPeriodEnd: true,
      cancelAtPeriodEnd: true,
    },
  });
  return created as SubscriptionData;
}

export async function upsertSubscriptionByCustomerId(
  stripeCustomerId: string,
  data: {
    plan: string;
    status: string;
    stripeSubscriptionId: string;
    stripePriceId: string;
    currentPeriodEnd: Date;
    cancelAtPeriodEnd: boolean;
  },
): Promise<void> {
  await prisma.subscription.updateMany({
    where: { stripeCustomerId },
    data,
  });
}

export async function setStripeCustomerId(
  userId: string,
  stripeCustomerId: string,
): Promise<void> {
  await prisma.subscription.upsert({
    where: { userId },
    create: { userId, plan: "free", status: "active", stripeCustomerId },
    update: { stripeCustomerId },
  });
}

export async function cancelSubscriptionInDb(
  stripeSubscriptionId: string,
): Promise<void> {
  await prisma.subscription.updateMany({
    where: { stripeSubscriptionId },
    data: { plan: "free", status: "canceled", stripeSubscriptionId: null, stripePriceId: null, currentPeriodEnd: null, cancelAtPeriodEnd: false },
  });
}
