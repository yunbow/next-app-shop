import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { logger } from "@/lib/logger";
import { SUBSCRIPTION_POINT_MULTIPLIER } from "@/features/subscription/config/plans";
import type { SubscriptionPlan } from "@/features/subscription/types";

/**
 * ポイントサブシステムの内部ヘルパー群。
 *
 * Why: Next.js の "use server" ファイルはすべての export が server action として
 * クライアントに露出してしまうため、トランザクション受け取り版のユーティリティや
 * 内部計算ロジックは必ず本ファイル（"use server" なし）に置く。
 * 本ファイルの関数は同一プロセス内（他の server action / API route）からのみ呼ばれる。
 */

/**
 * 注文トランザクション内からポイント付与を行うための TX 対応ヘルパー。
 * 呼び出し側が管理するトランザクションクライアントを受け取ることで、
 * 「注文作成 + ポイント付与 + Order.pointsEarned 書き込み」を単一 TX に収められる。
 * 返り値は tier multiplier 適用後の実際に付与されたポイント数。
 * 会員ランクの再計算は TX 外で呼び出し側が updateMembershipTier を実行する。
 */
export async function earnPointsInTx(
  tx: Prisma.TransactionClient,
  params: {
    userId: string;
    amount: number;
    description: string;
    orderId?: string;
    expiresAt?: Date;
  }
): Promise<number> {
  let userPoint = await tx.userPoint.findUnique({
    where: { userId: params.userId },
  });
  if (!userPoint) {
    userPoint = await tx.userPoint.create({
      data: { userId: params.userId },
    });
  }

  const tier = await tx.membershipTier.findUnique({
    where: { name: userPoint.membershipTier },
  });
  const tierMultiplier = tier?.pointMultiplier ?? 1.0;

  // サブスクリプションプランの倍率をtier倍率と比較し、高い方を採用する。
  // これにより上位プランの保証倍率が機能しつつ、累計ポイントで自然に上がったtierも尊重される。
  const subscription = await tx.subscription.findUnique({
    where: { userId: params.userId },
    select: { plan: true },
  });
  const subMultiplier = SUBSCRIPTION_POINT_MULTIPLIER[(subscription?.plan ?? "free") as SubscriptionPlan];
  const finalMultiplier = Math.max(tierMultiplier, subMultiplier);

  const finalAmount = Math.floor(params.amount * finalMultiplier);

  await tx.userPoint.update({
    where: { userId: params.userId },
    data: {
      totalPoints: { increment: finalAmount },
      currentPoints: { increment: finalAmount },
    },
  });
  await tx.pointTransaction.create({
    data: {
      userPointId: userPoint.id,
      type: "earn",
      amount: finalAmount,
      description: params.description,
      orderId: params.orderId,
      expiresAt: params.expiresAt,
    },
  });

  return finalAmount;
}

/**
 * TX 対応のポイント使用ヘルパー。
 * 残高不足時は Error を throw して呼び出し側の TX をロールバックさせる。
 */
export async function redeemPointsInTx(
  tx: Prisma.TransactionClient,
  params: { userId: string; points: number; orderId?: string }
): Promise<void> {
  const userPoint = await tx.userPoint.findUnique({
    where: { userId: params.userId },
  });
  if (!userPoint) {
    throw new Error("USER_POINT_NOT_FOUND");
  }
  if (userPoint.currentPoints < params.points) {
    throw new Error("INSUFFICIENT_POINTS");
  }
  await tx.userPoint.update({
    where: { userId: params.userId },
    data: { currentPoints: { decrement: params.points } },
  });
  await tx.pointTransaction.create({
    data: {
      userPointId: userPoint.id,
      type: "redeem",
      amount: -params.points,
      description: `ポイント使用: ${params.points}ポイント`,
      orderId: params.orderId,
    },
  });
}

/**
 * 累計ポイントに基づいて会員ランクを再計算する。
 * 原子性は必須ではないため TX 外で呼び出して構わない（単なる集計値の読み替え）。
 */
export async function updateMembershipTier(userId: string): Promise<void> {
  const userPoint = await prisma.userPoint.findUnique({
    where: { userId },
  });
  if (!userPoint) return;

  const tiers = await prisma.membershipTier.findMany({
    where: { minPoints: { lte: userPoint.totalPoints } },
    orderBy: { minPoints: "desc" },
    take: 1,
  });

  if (tiers.length > 0 && tiers[0].name !== userPoint.membershipTier) {
    await prisma.userPoint.update({
      where: { userId },
      data: { membershipTier: tiers[0].name },
    });
    logger.info({ userId, newTier: tiers[0].name }, "Membership tier updated");
  }
}

/**
 * 注文額からポイント付与額を計算する（100 円ごとに 1 ポイントの基準）。
 * 実際の付与量は tier multiplier を掛けた後の値。
 */
export function calculateEarnedPoints(orderAmount: number): number {
  return Math.floor(orderAmount / 100);
}
