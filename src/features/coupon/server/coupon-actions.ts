"use server";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logger, logSecurityEvent } from "@/lib/logger";
import type { ActionResult } from "@/lib/types/action-result";
import { ERROR_CODES } from "@/lib/types/error-codes";
import { checkRateLimit, RATE_LIMIT_PRESETS } from "@/lib/rate-limit";
import {
  CreateCouponSchema,
  UpdateCouponSchema,
  ApplyCouponSchema,
  ValidateCouponSchema,
  type CreateCouponInput,
  type UpdateCouponInput,
  type ApplyCouponInput,
  type ValidateCouponInput,
} from "../schema/coupon-schema";
import { applyCouponInTx, ApplyCouponError } from "./coupon-helpers";

/**
 * クーポンを作成（管理者のみ）
 */
export async function createCoupon(
  input: CreateCouponInput
): Promise<ActionResult<{ id: string }>> {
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
      logSecurityEvent("UNAUTHORIZED_ADMIN_ACCESS", {
        userId: session.user.id,
        action: "create_coupon",
      });
      return { success: false, error: "管理者権限が必要です", code: ERROR_CODES.FORBIDDEN };
    }

    // Rate Limiting
    const rateLimitResult = await checkRateLimit(
      `coupon:create:${session.user.id}`,
      RATE_LIMIT_PRESETS.WRITE
    );
    if (!rateLimitResult.success) {
      return {
        success: false,
        error: "リクエスト制限に達しました。しばらく待ってから再試行してください",
        code: ERROR_CODES.RATE_LIMIT_EXCEEDED,
      };
    }

    const validated = CreateCouponSchema.parse(input);

    // コード重複チェック
    const existing = await prisma.coupon.findUnique({
      where: { code: validated.code },
    });

    if (existing) {
      return { success: false, error: "このクーポンコードは既に使用されています", code: ERROR_CODES.ALREADY_EXISTS };
    }

    const coupon = await prisma.coupon.create({
      data: {
        code: validated.code,
        name: validated.name,
        description: validated.description,
        type: validated.type,
        value: validated.value,
        minAmount: validated.minAmount,
        maxDiscount: validated.maxDiscount,
        usageLimit: validated.usageLimit,
        startDate: new Date(validated.startDate),
        endDate: new Date(validated.endDate),
      },
    });

    logger.info({ couponId: coupon.id, code: coupon.code }, "Coupon created");

    return { success: true, data: { id: coupon.id } };
  } catch (error) {
    logger.error({ error }, "Failed to create coupon");
    return { success: false, error: "クーポンの作成に失敗しました", code: ERROR_CODES.INTERNAL_ERROR };
  }
}

/**
 * クーポンを更新（管理者のみ）
 */
export async function updateCoupon(
  input: UpdateCouponInput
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
      logSecurityEvent("UNAUTHORIZED_ADMIN_ACCESS", {
        userId: session.user.id,
        action: "update_coupon",
      });
      return { success: false, error: "管理者権限が必要です", code: ERROR_CODES.FORBIDDEN };
    }

    // Rate Limiting
    const rateLimitResult = await checkRateLimit(
      `coupon:update:${session.user.id}`,
      RATE_LIMIT_PRESETS.WRITE
    );
    if (!rateLimitResult.success) {
      return {
        success: false,
        error: "リクエスト制限に達しました。しばらく待ってから再試行してください",
        code: ERROR_CODES.RATE_LIMIT_EXCEEDED,
      };
    }

    const validated = UpdateCouponSchema.parse(input);

    const coupon = await prisma.coupon.findUnique({
      where: { id: validated.id },
    });

    if (!coupon) {
      return { success: false, error: "クーポンが見つかりません", code: ERROR_CODES.NOT_FOUND };
    }

    await prisma.coupon.update({
      where: { id: validated.id },
      data: {
        ...(validated.name && { name: validated.name }),
        ...(validated.description !== undefined && { description: validated.description }),
        ...(validated.isActive !== undefined && { isActive: validated.isActive }),
        ...(validated.usageLimit !== undefined && { usageLimit: validated.usageLimit }),
        ...(validated.endDate && { endDate: new Date(validated.endDate) }),
      },
    });

    logger.info({ couponId: validated.id }, "Coupon updated");

    return { success: true, data: undefined };
  } catch (error) {
    logger.error({ error }, "Failed to update coupon");
    return { success: false, error: "クーポンの更新に失敗しました", code: ERROR_CODES.INTERNAL_ERROR };
  }
}

/**
 * クーポンを削除（管理者のみ）
 */
export async function deleteCoupon(id: string): Promise<ActionResult> {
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
      logSecurityEvent("UNAUTHORIZED_ADMIN_ACCESS", {
        userId: session.user.id,
        action: "delete_coupon",
      });
      return { success: false, error: "管理者権限が必要です", code: ERROR_CODES.FORBIDDEN };
    }

    // Rate Limiting
    const rateLimitResult = await checkRateLimit(
      `coupon:delete:${session.user.id}`,
      RATE_LIMIT_PRESETS.WRITE
    );
    if (!rateLimitResult.success) {
      return {
        success: false,
        error: "リクエスト制限に達しました。しばらく待ってから再試行してください",
        code: ERROR_CODES.RATE_LIMIT_EXCEEDED,
      };
    }

    const coupon = await prisma.coupon.findUnique({
      where: { id },
    });

    if (!coupon) {
      return { success: false, error: "クーポンが見つかりません", code: ERROR_CODES.NOT_FOUND };
    }

    await prisma.coupon.delete({ where: { id } });

    logger.info({ couponId: id }, "Coupon deleted");

    return { success: true, data: undefined };
  } catch (error) {
    logger.error({ error }, "Failed to delete coupon");
    return { success: false, error: "クーポンの削除に失敗しました", code: ERROR_CODES.INTERNAL_ERROR };
  }
}

/**
 * クーポンを検証
 */
export async function validateCoupon(
  input: ValidateCouponInput
): Promise<ActionResult<{ discount: number; couponId: string }>> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return { success: false, error: "認証が必要です", code: ERROR_CODES.UNAUTHORIZED };
    }

    // Rate Limiting
    const rateLimitResult = await checkRateLimit(
      `coupon:validate:${session.user.id}`,
      RATE_LIMIT_PRESETS.STANDARD
    );
    if (!rateLimitResult.success) {
      return {
        success: false,
        error: "リクエスト制限に達しました。しばらく待ってから再試行してください",
        code: ERROR_CODES.RATE_LIMIT_EXCEEDED,
      };
    }

    const validated = ValidateCouponSchema.parse(input);

    const coupon = await prisma.coupon.findUnique({
      where: { code: validated.code },
    });

    if (!coupon) {
      return { success: false, error: "クーポンが見つかりません", code: ERROR_CODES.NOT_FOUND };
    }

    // 有効性チェック
    if (!coupon.isActive) {
      return { success: false, error: "このクーポンは無効です", code: ERROR_CODES.INVALID_INPUT };
    }

    const now = new Date();
    if (now < coupon.startDate) {
      return { success: false, error: "このクーポンはまだ有効ではありません", code: ERROR_CODES.INVALID_INPUT };
    }

    if (now > coupon.endDate) {
      return { success: false, error: "このクーポンは期限切れです", code: ERROR_CODES.INVALID_INPUT };
    }

    // 使用回数チェック
    if (coupon.usageLimit && coupon.usageCount >= coupon.usageLimit) {
      return { success: false, error: "このクーポンは使用回数の上限に達しています", code: ERROR_CODES.INVALID_INPUT };
    }

    // 最低購入金額チェック
    if (coupon.minAmount && validated.orderAmount < coupon.minAmount) {
      return {
        success: false,
        error: `このクーポンは${coupon.minAmount}円以上の購入で使用できます`,
        code: ERROR_CODES.INVALID_INPUT,
      };
    }

    // 割引額計算
    let discount = 0;
    if (coupon.type === "fixed") {
      discount = coupon.value;
    } else if (coupon.type === "percentage") {
      discount = validated.orderAmount * (coupon.value / 100);
      if (coupon.maxDiscount && discount > coupon.maxDiscount) {
        discount = coupon.maxDiscount;
      }
    }
    // free_shippingの場合は別途処理

    return { success: true, data: { discount, couponId: coupon.id } };
  } catch (error) {
    logger.error({ error }, "Failed to validate coupon");
    return { success: false, error: "クーポンの検証に失敗しました", code: ERROR_CODES.INTERNAL_ERROR };
  }
}

/**
 * クーポン一覧を取得（管理者のみ）
 */
export async function getAllCoupons(): Promise<ActionResult<any>> {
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
      `coupon:list:${session.user.id}`,
      RATE_LIMIT_PRESETS.RELAXED
    );
    if (!rateLimitResult.success) {
      return {
        success: false,
        error: "リクエスト制限に達しました。しばらく待ってから再試行してください",
        code: ERROR_CODES.RATE_LIMIT_EXCEEDED,
      };
    }

    const coupons = await prisma.coupon.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        _count: {
          select: { usages: true },
        },
      },
    });

    return { success: true, data: coupons };
  } catch (error) {
    logger.error({ error }, "Failed to get coupons");
    return { success: false, error: "クーポン一覧の取得に失敗しました", code: ERROR_CODES.INTERNAL_ERROR };
  }
}

/**
 * ユーザーのクーポン使用履歴を取得
 */
export async function getUserCouponUsages(): Promise<ActionResult<any>> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return { success: false, error: "認証が必要です", code: ERROR_CODES.UNAUTHORIZED };
    }

    // Rate Limiting
    const rateLimitResult = await checkRateLimit(
      `coupon:usage:${session.user.id}`,
      RATE_LIMIT_PRESETS.RELAXED
    );
    if (!rateLimitResult.success) {
      return {
        success: false,
        error: "リクエスト制限に達しました。しばらく待ってから再試行してください",
        code: ERROR_CODES.RATE_LIMIT_EXCEEDED,
      };
    }

    const usages = await prisma.couponUsage.findMany({
      where: { userId: session.user.id },
      include: {
        coupon: {
          select: {
            code: true,
            name: true,
            type: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return { success: true, data: usages };
  } catch (error) {
    logger.error({ error }, "Failed to get coupon usages");
    return { success: false, error: "クーポン使用履歴の取得に失敗しました", code: ERROR_CODES.INTERNAL_ERROR };
  }
}

/**
 * クーポンを注文に適用
 *
 * `ApplyCouponInput = { orderId, code }` を受け取り、対象注文が pending で
 * かつまだクーポン未適用のときだけ applyCouponInTx を 1 トランザクションで実行する。
 * CouponUsage 作成・Coupon.usageCount 増分・Order.couponId / discount / totalAmount 更新が
 * 原子化されるため、集計テーブルと Order のスカラー値が乖離しない。
 */
export async function applyCoupon(
  input: ApplyCouponInput
): Promise<ActionResult<{ discount: number; couponId: string }>> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return { success: false, error: "認証が必要です", code: ERROR_CODES.UNAUTHORIZED };
    }

    const rateLimitResult = await checkRateLimit(
      `coupon:apply:${session.user.id}`,
      RATE_LIMIT_PRESETS.WRITE
    );
    if (!rateLimitResult.success) {
      return {
        success: false,
        error: "リクエスト制限に達しました。しばらく待ってから再試行してください",
        code: ERROR_CODES.RATE_LIMIT_EXCEEDED,
      };
    }

    const validated = ApplyCouponSchema.parse(input);

    try {
      const result = await prisma.$transaction(async (tx) => {
        return await applyCouponInTx(tx, {
          userId: session.user.id,
          orderId: validated.orderId,
          code: validated.code,
        });
      });

      logger.info(
        { orderId: validated.orderId, couponId: result.couponId, discount: result.discount },
        "Coupon applied to order"
      );

      return {
        success: true,
        data: { discount: result.discount, couponId: result.couponId },
      };
    } catch (txError) {
      if (txError instanceof ApplyCouponError) {
        switch (txError.reason) {
          case "ORDER_NOT_FOUND":
            return { success: false, error: "注文が見つかりません", code: ERROR_CODES.NOT_FOUND };
          case "ORDER_NOT_OWNED":
            logSecurityEvent("IDOR_ATTEMPT", {
              userId: session.user.id,
              resource: "order",
              resourceId: validated.orderId,
              action: "apply_coupon",
            });
            return { success: false, error: "この操作を実行する権限がありません", code: ERROR_CODES.FORBIDDEN };
          case "ORDER_NOT_PENDING":
            return { success: false, error: "確定済みの注文にはクーポンを適用できません", code: ERROR_CODES.INVALID_INPUT };
          case "ORDER_HAS_COUPON":
            return { success: false, error: "この注文には既にクーポンが適用されています", code: ERROR_CODES.ALREADY_EXISTS };
          case "COUPON_NOT_FOUND":
            return { success: false, error: "クーポンが見つかりません", code: ERROR_CODES.NOT_FOUND };
          case "COUPON_INACTIVE":
            return { success: false, error: "このクーポンは無効です", code: ERROR_CODES.INVALID_INPUT };
          case "COUPON_NOT_STARTED":
            return { success: false, error: "このクーポンはまだ有効ではありません", code: ERROR_CODES.INVALID_INPUT };
          case "COUPON_EXPIRED":
            return { success: false, error: "このクーポンは期限切れです", code: ERROR_CODES.INVALID_INPUT };
          case "COUPON_LIMIT_REACHED":
            return { success: false, error: "このクーポンは使用回数の上限に達しています", code: ERROR_CODES.INVALID_INPUT };
          case "COUPON_MIN_AMOUNT":
            return {
              success: false,
              error: `このクーポンは${txError.detail}円以上の購入で使用できます`,
              code: ERROR_CODES.INVALID_INPUT,
            };
        }
      }
      throw txError;
    }
  } catch (error) {
    logger.error({ error }, "Failed to apply coupon");
    return { success: false, error: "クーポンの適用に失敗しました", code: ERROR_CODES.INTERNAL_ERROR };
  }
}
