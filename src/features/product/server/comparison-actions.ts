"use server";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logger, logSecurityEvent } from "@/lib/logger";
import type { ActionResult } from "@/lib/types/action-result";
import { ERROR_CODES } from "@/lib/types/error-codes";
import { checkRateLimit, RATE_LIMIT_PRESETS } from "@/lib/rate-limit";
import {
  CreateComparisonSchema,
  UpdateComparisonSchema,
  AddToComparisonSchema,
  RemoveFromComparisonSchema,
  type CreateComparisonInput,
  type UpdateComparisonInput,
  type AddToComparisonInput,
  type RemoveFromComparisonInput,
} from "../schema/comparison-schema";

/**
 * 商品比較リストを作成
 */
export async function createComparison(
  input: CreateComparisonInput
): Promise<ActionResult<{ id: string }>> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return { success: false, error: "認証が必要です", code: ERROR_CODES.UNAUTHORIZED };
    }

    // Rate Limiting
    const rateLimitResult = await checkRateLimit(
      `comparison:create:${session.user.id}`,
      RATE_LIMIT_PRESETS.WRITE
    );
    if (!rateLimitResult.success) {
      return {
        success: false,
        error: "リクエスト制限に達しました。しばらく待ってから再試行してください",
        code: ERROR_CODES.RATE_LIMIT_EXCEEDED,
      };
    }

    const validated = CreateComparisonSchema.parse(input);

    const comparison = await prisma.productComparison.create({
      data: {
        name: validated.name,
        userId: session.user.id,
        items: {
          create: validated.productIds.map((productId: string) => ({
            productId,
          })),
        },
      },
    });

    logger.info({ comparisonId: comparison.id, userId: session.user.id }, "Comparison created");

    return { success: true, data: { id: comparison.id } };
  } catch (error) {
    logger.error({ error }, "Failed to create comparison");
    return { success: false, error: "比較リストの作成に失敗しました", code: ERROR_CODES.INTERNAL_ERROR };
  }
}

/**
 * 商品比較リストを更新
 */
export async function updateComparison(
  input: UpdateComparisonInput
): Promise<ActionResult> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return { success: false, error: "認証が必要です", code: ERROR_CODES.UNAUTHORIZED };
    }

    // Rate Limiting
    const rateLimitResult = await checkRateLimit(
      `comparison:update:${session.user.id}`,
      RATE_LIMIT_PRESETS.WRITE
    );
    if (!rateLimitResult.success) {
      return {
        success: false,
        error: "リクエスト制限に達しました。しばらく待ってから再試行してください",
        code: ERROR_CODES.RATE_LIMIT_EXCEEDED,
      };
    }

    const validated = UpdateComparisonSchema.parse(input);

    const comparison = await prisma.productComparison.findUnique({
      where: { id: validated.id },
      select: { userId: true },
    });

    if (!comparison) {
      return { success: false, error: "比較リストが見つかりません", code: ERROR_CODES.NOT_FOUND };
    }

    if (comparison.userId !== session.user.id) {
      logSecurityEvent("IDOR_ATTEMPT", {
        userId: session.user.id,
        comparisonId: validated.id,
        action: "update_comparison",
      });
      return { success: false, error: "この比較リストを編集する権限がありません", code: ERROR_CODES.FORBIDDEN };
    }

    await prisma.productComparison.update({
      where: { id: validated.id },
      data: {
        ...(validated.name && { name: validated.name }),
      },
    });

    logger.info({ comparisonId: validated.id, userId: session.user.id }, "Comparison updated");

    return { success: true, data: undefined };
  } catch (error) {
    logger.error({ error }, "Failed to update comparison");
    return { success: false, error: "比較リストの更新に失敗しました", code: ERROR_CODES.INTERNAL_ERROR };
  }
}

/**
 * 商品比較リストを削除
 */
export async function deleteComparison(id: string): Promise<ActionResult> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return { success: false, error: "認証が必要です", code: ERROR_CODES.UNAUTHORIZED };
    }

    // Rate Limiting
    const rateLimitResult = await checkRateLimit(
      `comparison:delete:${session.user.id}`,
      RATE_LIMIT_PRESETS.WRITE
    );
    if (!rateLimitResult.success) {
      return {
        success: false,
        error: "リクエスト制限に達しました。しばらく待ってから再試行してください",
        code: ERROR_CODES.RATE_LIMIT_EXCEEDED,
      };
    }

    const comparison = await prisma.productComparison.findUnique({
      where: { id },
      select: { userId: true },
    });

    if (!comparison) {
      return { success: false, error: "比較リストが見つかりません", code: ERROR_CODES.NOT_FOUND };
    }

    if (comparison.userId !== session.user.id) {
      logSecurityEvent("IDOR_ATTEMPT", {
        userId: session.user.id,
        comparisonId: id,
        action: "delete_comparison",
      });
      return { success: false, error: "この比較リストを削除する権限がありません", code: ERROR_CODES.FORBIDDEN };
    }

    await prisma.productComparison.delete({ where: { id } });

    logger.info({ comparisonId: id, userId: session.user.id }, "Comparison deleted");

    return { success: true, data: undefined };
  } catch (error) {
    logger.error({ error }, "Failed to delete comparison");
    return { success: false, error: "比較リストの削除に失敗しました", code: ERROR_CODES.INTERNAL_ERROR };
  }
}

/**
 * 商品を比較リストに追加
 */
export async function addToComparison(
  input: AddToComparisonInput
): Promise<ActionResult> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return { success: false, error: "認証が必要です", code: ERROR_CODES.UNAUTHORIZED };
    }

    // Rate Limiting
    const rateLimitResult = await checkRateLimit(
      `comparison:add:${session.user.id}`,
      RATE_LIMIT_PRESETS.WRITE
    );
    if (!rateLimitResult.success) {
      return {
        success: false,
        error: "リクエスト制限に達しました。しばらく待ってから再試行してください",
        code: ERROR_CODES.RATE_LIMIT_EXCEEDED,
      };
    }

    const validated = AddToComparisonSchema.parse(input);

    const comparison = await prisma.productComparison.findUnique({
      where: { id: validated.comparisonId },
      select: { userId: true, _count: { select: { items: true } } },
    });

    if (!comparison) {
      return { success: false, error: "比較リストが見つかりません", code: ERROR_CODES.NOT_FOUND };
    }

    if (comparison.userId !== session.user.id) {
      logSecurityEvent("IDOR_ATTEMPT", {
        userId: session.user.id,
        comparisonId: validated.comparisonId,
        action: "add_to_comparison",
      });
      return { success: false, error: "この比較リストを編集する権限がありません", code: ERROR_CODES.FORBIDDEN };
    }

    if (comparison._count.items >= 5) {
      return { success: false, error: "比較リストは最大5つまでです", code: ERROR_CODES.COMPARISON_LIMIT_EXCEEDED };
    }

    await prisma.comparisonItem.create({
      data: {
        comparisonId: validated.comparisonId,
        productId: validated.productId,
      },
    });

    logger.info(
      { comparisonId: validated.comparisonId, productId: validated.productId },
      "Product added to comparison"
    );

    return { success: true, data: undefined };
  } catch (error) {
    logger.error({ error }, "Failed to add product to comparison");
    return { success: false, error: "商品の追加に失敗しました", code: ERROR_CODES.INTERNAL_ERROR };
  }
}

/**
 * 商品を比較リストから削除
 */
export async function removeFromComparison(
  input: RemoveFromComparisonInput
): Promise<ActionResult> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return { success: false, error: "認証が必要です", code: ERROR_CODES.UNAUTHORIZED };
    }

    // Rate Limiting
    const rateLimitResult = await checkRateLimit(
      `comparison:remove:${session.user.id}`,
      RATE_LIMIT_PRESETS.WRITE
    );
    if (!rateLimitResult.success) {
      return {
        success: false,
        error: "リクエスト制限に達しました。しばらく待ってから再試行してください",
        code: ERROR_CODES.RATE_LIMIT_EXCEEDED,
      };
    }

    const validated = RemoveFromComparisonSchema.parse(input);

    const comparison = await prisma.productComparison.findUnique({
      where: { id: validated.comparisonId },
      select: { userId: true },
    });

    if (!comparison) {
      return { success: false, error: "比較リストが見つかりません", code: ERROR_CODES.NOT_FOUND };
    }

    if (comparison.userId !== session.user.id) {
      logSecurityEvent("IDOR_ATTEMPT", {
        userId: session.user.id,
        comparisonId: validated.comparisonId,
        action: "remove_from_comparison",
      });
      return { success: false, error: "この比較リストを編集する権限がありません", code: ERROR_CODES.FORBIDDEN };
    }

    await prisma.comparisonItem.delete({
      where: {
        comparisonId_productId: {
          comparisonId: validated.comparisonId,
          productId: validated.productId,
        },
      },
    });

    logger.info(
      { comparisonId: validated.comparisonId, productId: validated.productId },
      "Product removed from comparison"
    );

    return { success: true, data: undefined };
  } catch (error) {
    logger.error({ error }, "Failed to remove product from comparison");
    return { success: false, error: "商品の削除に失敗しました", code: ERROR_CODES.INTERNAL_ERROR };
  }
}

/**
 * ユーザーの比較リスト一覧を取得
 */
export async function getUserComparisons(): Promise<ActionResult<any>> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return { success: false, error: "認証が必要です", code: ERROR_CODES.UNAUTHORIZED };
    }

    // Rate Limiting
    const rateLimitResult = await checkRateLimit(
      `comparison:list:${session.user.id}`,
      RATE_LIMIT_PRESETS.RELAXED
    );
    if (!rateLimitResult.success) {
      return {
        success: false,
        error: "リクエスト制限に達しました。しばらく待ってから再試行してください",
        code: ERROR_CODES.RATE_LIMIT_EXCEEDED,
      };
    }

    const comparisons = await prisma.productComparison.findMany({
      where: { userId: session.user.id },
      include: {
        items: {
          select: {
            productId: true,
          },
        },
        _count: {
          select: { items: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return { success: true, data: comparisons };
  } catch (error) {
    logger.error({ error }, "Failed to get user comparisons");
    return { success: false, error: "比較リストの取得に失敗しました", code: ERROR_CODES.INTERNAL_ERROR };
  }
}

/**
 * 比較リストの詳細を取得（商品情報含む）
 */
export async function getComparisonDetails(id: string): Promise<ActionResult<any>> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return { success: false, error: "認証が必要です", code: ERROR_CODES.UNAUTHORIZED };
    }

    // Rate Limiting
    const rateLimitResult = await checkRateLimit(
      `comparison:details:${session.user.id}`,
      RATE_LIMIT_PRESETS.RELAXED
    );
    if (!rateLimitResult.success) {
      return {
        success: false,
        error: "リクエスト制限に達しました。しばらく待ってから再試行してください",
        code: ERROR_CODES.RATE_LIMIT_EXCEEDED,
      };
    }

    const comparison = await prisma.productComparison.findUnique({
      where: { id },
      include: {
        items: {
          include: {
            // productId のみ保存しているため、別途取得が必要
          },
        },
      },
    });

    if (!comparison) {
      return { success: false, error: "比較リストが見つかりません", code: ERROR_CODES.NOT_FOUND };
    }

    if (comparison.userId !== session.user.id) {
      return { success: false, error: "この比較リストを閲覧する権限がありません", code: ERROR_CODES.FORBIDDEN };
    }

    // 商品情報を取得
    const productIds = comparison.items.map((item: { productId: string }) => item.productId);
    const products = await prisma.product.findMany({
      where: { id: { in: productIds } },
      include: {
        reviews: {
          select: {
            rating: true,
          },
        },
        categories: {
          include: {
            category: true,
          },
        },
      },
    });

    // 平均評価を計算
    const productsWithRating = products.map((product: any) => ({
      ...product,
      averageRating:
        product.reviews.length > 0
          ? product.reviews.reduce((sum: number, r: { rating: number }) => sum + r.rating, 0) /
            product.reviews.length
          : 0,
      reviewCount: product.reviews.length,
    }));

    return {
      success: true,
      data: {
        ...comparison,
        products: productsWithRating,
      },
    };
  } catch (error) {
    logger.error({ error }, "Failed to get comparison details");
    return { success: false, error: "比較リストの詳細取得に失敗しました", code: ERROR_CODES.INTERNAL_ERROR };
  }
}
