"use server";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logger } from "@/lib/logger";
import type { ActionResult } from "@/lib/types/action-result";
import { ERROR_CODES } from "@/lib/types/error-codes";
import { checkRateLimit, RATE_LIMIT_PRESETS } from "@/lib/rate-limit";
import {
  RedeemPointsSchema,
  EarnPointsSchema,
  GrantBonusPointsSchema,
  type RedeemPointsInput,
  type EarnPointsInput,
  type GrantBonusPointsInput,
} from "../schema/point-schema";
import {
  earnPointsInTx,
  redeemPointsInTx,
  updateMembershipTier,
} from "./point-helpers";

/**
 * ユーザーのポイント情報を取得
 */
export async function getUserPoints(): Promise<ActionResult<any>> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return { success: false, error: "認証が必要です", code: ERROR_CODES.UNAUTHORIZED };
    }

    // Rate Limiting
    const rateLimitResult = await checkRateLimit(
      `point:get:${session.user.id}`,
      RATE_LIMIT_PRESETS.RELAXED
    );
    if (!rateLimitResult.success) {
      return {
        success: false,
        error: "リクエスト制限に達しました。しばらく待ってから再試行してください",
        code: ERROR_CODES.RATE_LIMIT_EXCEEDED,
      };
    }

    let userPoint = await prisma.userPoint.findUnique({
      where: { userId: session.user.id },
      include: {
        transactions: {
          orderBy: { createdAt: "desc" },
          take: 10,
        },
      },
    });

    // ポイントレコードがない場合は作成
    if (!userPoint) {
      userPoint = await prisma.userPoint.create({
        data: {
          userId: session.user.id,
        },
        include: {
          transactions: true,
        },
      });
    }

    return { success: true, data: userPoint };
  } catch (error) {
    logger.error({ error }, "Failed to get user points");
    return { success: false, error: "ポイント情報の取得に失敗しました", code: ERROR_CODES.INTERNAL_ERROR };
  }
}

/**
 * ポイントを使用
 */
export async function redeemPoints(
  input: RedeemPointsInput
): Promise<ActionResult> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return { success: false, error: "認証が必要です", code: ERROR_CODES.UNAUTHORIZED };
    }

    // Rate Limiting
    const rateLimitResult = await checkRateLimit(
      `point:redeem:${session.user.id}`,
      RATE_LIMIT_PRESETS.WRITE
    );
    if (!rateLimitResult.success) {
      return {
        success: false,
        error: "リクエスト制限に達しました。しばらく待ってから再試行してください",
        code: ERROR_CODES.RATE_LIMIT_EXCEEDED,
      };
    }

    const validated = RedeemPointsSchema.parse(input);

    // redeemPointsInTx に委譲し、同一 TX で Order.pointsUsed を累積加算する。
    // これにより「ポイント減算・PointTransaction 作成・Order.pointsUsed 更新」が原子化され、
    // Order の denormalized scalar と PointTransaction の集計が乖離しない。
    try {
      await prisma.$transaction(async (tx) => {
        await redeemPointsInTx(tx, {
          userId: session.user.id,
          points: validated.points,
          orderId: validated.orderId,
        });
        if (validated.orderId) {
          await tx.order.update({
            where: { id: validated.orderId },
            data: { pointsUsed: { increment: validated.points } },
          });
        }
      });
    } catch (txError) {
      if (txError instanceof Error) {
        if (txError.message === "USER_POINT_NOT_FOUND") {
          return { success: false, error: "ポイント情報が見つかりません", code: ERROR_CODES.NOT_FOUND };
        }
        if (txError.message === "INSUFFICIENT_POINTS") {
          return { success: false, error: "ポイントが不足しています", code: ERROR_CODES.INVALID_INPUT };
        }
      }
      throw txError;
    }

    logger.info(
      { userId: session.user.id, points: validated.points },
      "Points redeemed"
    );

    return { success: true, data: undefined };
  } catch (error) {
    logger.error({ error }, "Failed to redeem points");
    return { success: false, error: "ポイントの使用に失敗しました", code: ERROR_CODES.INTERNAL_ERROR };
  }
}

/**
 * ポイントを付与（内部用）
 */
export async function earnPoints(
  input: EarnPointsInput
): Promise<ActionResult> {
  try {
    const validated = EarnPointsSchema.parse(input);

    // earnPointsInTx に委譲し、同一 TX で Order.pointsEarned を累積加算する。
    // これにより「ポイント加算・PointTransaction 作成・Order.pointsEarned 更新」が原子化される。
    const finalAmount = await prisma.$transaction(async (tx) => {
      const granted = await earnPointsInTx(tx, {
        userId: validated.userId,
        amount: validated.amount,
        description: validated.description,
        orderId: validated.orderId,
        expiresAt: validated.expiresAt ? new Date(validated.expiresAt) : undefined,
      });
      if (validated.orderId) {
        await tx.order.update({
          where: { id: validated.orderId },
          data: { pointsEarned: { increment: granted } },
        });
      }
      return granted;
    });

    // 会員ランク更新は集計テーブルの単純な読み替えなので TX 外で実行。
    await updateMembershipTier(validated.userId);

    logger.info(
      { userId: validated.userId, points: finalAmount },
      "Points earned"
    );

    return { success: true, data: undefined };
  } catch (error) {
    logger.error({ error }, "Failed to earn points");
    return { success: false, error: "ポイントの付与に失敗しました", code: ERROR_CODES.INTERNAL_ERROR };
  }
}

/**
 * ボーナスポイントを付与（管理者のみ）
 */
export async function grantBonusPoints(
  input: GrantBonusPointsInput
): Promise<ActionResult> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return { success: false, error: "認証が必要です", code: ERROR_CODES.UNAUTHORIZED };
    }

    // 管理者チェック
    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { isAdmin: true },
    });

    if (!user?.isAdmin) {
      return { success: false, error: "管理者権限が必要です", code: ERROR_CODES.FORBIDDEN };
    }

    // Rate Limiting
    const rateLimitResult = await checkRateLimit(
      `point:bonus:${session.user.id}`,
      RATE_LIMIT_PRESETS.WRITE
    );
    if (!rateLimitResult.success) {
      return {
        success: false,
        error: "リクエスト制限に達しました。しばらく待ってから再試行してください",
        code: ERROR_CODES.RATE_LIMIT_EXCEEDED,
      };
    }

    const validated = GrantBonusPointsSchema.parse(input);

    let userPoint = await prisma.userPoint.findUnique({
      where: { userId: validated.userId },
    });

    if (!userPoint) {
      userPoint = await prisma.userPoint.create({
        data: {
          userId: validated.userId,
        },
      });
    }

    // トランザクション処理
    await prisma.$transaction([
      prisma.userPoint.update({
        where: { userId: validated.userId },
        data: {
          totalPoints: {
            increment: validated.amount,
          },
          currentPoints: {
            increment: validated.amount,
          },
        },
      }),
      prisma.pointTransaction.create({
        data: {
          userPointId: userPoint.id,
          type: "bonus",
          amount: validated.amount,
          description: validated.description,
        },
      }),
    ]);

    await updateMembershipTier(validated.userId);

    logger.info(
      { userId: validated.userId, points: validated.amount },
      "Bonus points granted"
    );

    return { success: true, data: undefined };
  } catch (error) {
    logger.error({ error }, "Failed to grant bonus points");
    return { success: false, error: "ボーナスポイントの付与に失敗しました", code: ERROR_CODES.INTERNAL_ERROR };
  }
}

/**
 * ポイント取引履歴を取得
 */
export async function getPointTransactions(
  limit: number = 50
): Promise<ActionResult<any>> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return { success: false, error: "認証が必要です", code: ERROR_CODES.UNAUTHORIZED };
    }

    // Rate Limiting
    const rateLimitResult = await checkRateLimit(
      `point:transactions:${session.user.id}`,
      RATE_LIMIT_PRESETS.RELAXED
    );
    if (!rateLimitResult.success) {
      return {
        success: false,
        error: "リクエスト制限に達しました。しばらく待ってから再試行してください",
        code: ERROR_CODES.RATE_LIMIT_EXCEEDED,
      };
    }

    const userPoint = await prisma.userPoint.findUnique({
      where: { userId: session.user.id },
    });

    if (!userPoint) {
      return { success: true, data: [] };
    }

    const transactions = await prisma.pointTransaction.findMany({
      where: { userPointId: userPoint.id },
      orderBy: { createdAt: "desc" },
      take: limit,
    });

    return { success: true, data: transactions };
  } catch (error) {
    logger.error({ error }, "Failed to get point transactions");
    return { success: false, error: "ポイント履歴の取得に失敗しました", code: ERROR_CODES.INTERNAL_ERROR };
  }
}

/**
 * 会員ランク一覧を取得
 */
export async function getMembershipTiers(): Promise<ActionResult<any>> {
  try {
    // Rate Limiting
    const rateLimitResult = await checkRateLimit(
      `point:tiers:${Date.now()}`,
      RATE_LIMIT_PRESETS.RELAXED
    );
    if (!rateLimitResult.success) {
      return {
        success: false,
        error: "リクエスト制限に達しました。しばらく待ってから再試行してください",
        code: ERROR_CODES.RATE_LIMIT_EXCEEDED,
      };
    }

    const tiers = await prisma.membershipTier.findMany({
      orderBy: { minPoints: "asc" },
    });

    return { success: true, data: tiers };
  } catch (error) {
    logger.error({ error }, "Failed to get membership tiers");
    return { success: false, error: "会員ランク情報の取得に失敗しました", code: ERROR_CODES.INTERNAL_ERROR };
  }
}
