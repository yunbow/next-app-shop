"use server";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logger } from "@/lib/logger";
import type { ActionResult } from "@/lib/types/action-result";
import { ERROR_CODES } from "@/lib/types/error-codes";
import { checkRateLimit, RATE_LIMIT_PRESETS } from "@/lib/rate-limit";
import {
  AddToWishlistSchema,
  RemoveFromWishlistSchema,
  type AddToWishlistInput,
  type RemoveFromWishlistInput,
} from "../schema/wishlist-schema";
import { WISHLIST_LIMIT } from "@/features/subscription/config/plans";
import type { SubscriptionPlan } from "@/features/subscription/types";

export async function addToWishlist(
  input: AddToWishlistInput
): Promise<ActionResult> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return { success: false, error: "認証が必要です", code: ERROR_CODES.UNAUTHORIZED };
    }

    // Rate Limiting
    const rateLimitResult = await checkRateLimit(
      `wishlist:add:${session.user.id}`,
      RATE_LIMIT_PRESETS.WRITE
    );
    if (!rateLimitResult.success) {
      return {
        success: false,
        error: "リクエスト制限に達しました。しばらく待ってから再試行してください",
        code: ERROR_CODES.RATE_LIMIT_EXCEEDED,
      };
    }

    const validated = AddToWishlistSchema.parse(input);

    // プラン別ウィッシュリスト上限チェック
    const subscription = await prisma.subscription.findUnique({
      where: { userId: session.user.id },
      select: { plan: true },
    });
    const plan = (subscription?.plan ?? "free") as SubscriptionPlan;
    const limit = WISHLIST_LIMIT[plan];
    const currentCount = await prisma.wishlistItem.count({
      where: { userId: session.user.id },
    });
    if (currentCount >= limit) {
      const limitLabel = limit === Number.MAX_SAFE_INTEGER ? "無制限" : `${limit}件`;
      return {
        success: false,
        error: `ウィッシュリストの上限（${limitLabel}）に達しました。プランをアップグレードしてください`,
        code: ERROR_CODES.WISHLIST_LIMIT_EXCEEDED,
      };
    }

    // 既存チェック
    const existing = await prisma.wishlistItem.findUnique({
      where: {
        userId_productId: {
          userId: session.user.id,
          productId: validated.productId,
        },
      },
    });

    if (existing) {
      return { success: false, error: "既にウィッシュリストに追加されています", code: ERROR_CODES.WISHLIST_ALREADY_EXISTS };
    }

    await prisma.wishlistItem.create({
      data: {
        userId: session.user.id,
        productId: validated.productId,
      },
    });

    logger.info({ productId: validated.productId, userId: session.user.id }, "Added to wishlist");

    return { success: true, data: undefined };
  } catch (error) {
    logger.error({ error }, "Failed to add to wishlist");
    return { success: false, error: "ウィッシュリストへの追加に失敗しました", code: ERROR_CODES.INTERNAL_ERROR };
  }
}

export async function removeFromWishlist(
  input: RemoveFromWishlistInput
): Promise<ActionResult> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return { success: false, error: "認証が必要です", code: ERROR_CODES.UNAUTHORIZED };
    }

    // Rate Limiting
    const rateLimitResult = await checkRateLimit(
      `wishlist:remove:${session.user.id}`,
      RATE_LIMIT_PRESETS.WRITE
    );
    if (!rateLimitResult.success) {
      return {
        success: false,
        error: "リクエスト制限に達しました。しばらく待ってから再試行してください",
        code: ERROR_CODES.RATE_LIMIT_EXCEEDED,
      };
    }

    const validated = RemoveFromWishlistSchema.parse(input);

    await prisma.wishlistItem.delete({
      where: {
        userId_productId: {
          userId: session.user.id,
          productId: validated.productId,
        },
      },
    });

    logger.info({ productId: validated.productId, userId: session.user.id }, "Removed from wishlist");

    return { success: true, data: undefined };
  } catch (error) {
    logger.error({ error }, "Failed to remove from wishlist");
    return { success: false, error: "ウィッシュリストからの削除に失敗しました", code: ERROR_CODES.INTERNAL_ERROR };
  }
}

export async function getUserWishlist(): Promise<ActionResult<any>> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return { success: false, error: "認証が必要です", code: ERROR_CODES.UNAUTHORIZED };
    }

    // Rate Limiting
    const rateLimitResult = await checkRateLimit(
      `wishlist:list:${session.user.id}`,
      RATE_LIMIT_PRESETS.RELAXED
    );
    if (!rateLimitResult.success) {
      return {
        success: false,
        error: "リクエスト制限に達しました。しばらく待ってから再試行してください",
        code: ERROR_CODES.RATE_LIMIT_EXCEEDED,
      };
    }

    const wishlist = await prisma.wishlistItem.findMany({
      where: { userId: session.user.id },
      include: {
        // productId のみ保存
      },
      orderBy: { createdAt: "desc" },
    });

    const productIds = wishlist.map((item: { productId: string }) => item.productId);
    const products = await prisma.product.findMany({
      where: { id: { in: productIds } },
      include: {
        reviews: {
          select: { rating: true },
        },
      },
    });

    return { success: true, data: products };
  } catch (error) {
    logger.error({ error }, "Failed to get wishlist");
    return { success: false, error: "ウィッシュリストの取得に失敗しました", code: ERROR_CODES.INTERNAL_ERROR };
  }
}
