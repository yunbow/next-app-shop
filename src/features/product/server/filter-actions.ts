"use server";

import { prisma } from "@/lib/prisma";
import { logger } from "@/lib/logger";
import type { ActionResult } from "@/lib/types/action-result";
import { ERROR_CODES } from "@/lib/types/error-codes";
import { checkRateLimit, RATE_LIMIT_PRESETS } from "@/lib/rate-limit";
import {
  ProductFilterSchema,
  type ProductFilterInput,
} from "../schema/filter-schema";

export async function searchProducts(
  input: ProductFilterInput
): Promise<ActionResult<any>> {
  try {
    // Rate Limiting (IP-based would be better, using generic key for now)
    const rateLimitResult = await checkRateLimit(
      `search:products:${Date.now()}`,
      RATE_LIMIT_PRESETS.SEARCH
    );
    if (!rateLimitResult.success) {
      return {
        success: false,
        error: "リクエスト制限に達しました。しばらく待ってから再試行してください",
        code: ERROR_CODES.RATE_LIMIT_EXCEEDED,
      };
    }

    const validated = ProductFilterSchema.parse(input);

    const where: any = {};

    // テキスト検索
    if (validated.query) {
      where.OR = [
        { name: { contains: validated.query } },
        { description: { contains: validated.query } },
      ];
    }

    // カテゴリフィルター
    if (validated.categoryIds && validated.categoryIds.length > 0) {
      where.categories = {
        some: {
          categoryId: { in: validated.categoryIds },
        },
      };
    }

    // タグフィルター
    if (validated.tagIds && validated.tagIds.length > 0) {
      where.tags = {
        some: {
          tagId: { in: validated.tagIds },
        },
      };
    }

    // 価格フィルター
    if (validated.minPrice !== undefined || validated.maxPrice !== undefined) {
      where.price = {};
      if (validated.minPrice !== undefined) {
        where.price.gte = validated.minPrice;
      }
      if (validated.maxPrice !== undefined) {
        where.price.lte = validated.maxPrice;
      }
    }

    // 在庫フィルター
    if (validated.inStock) {
      where.stock = { gt: 0 };
    }

    // カーソルページネーション
    if (validated.cursor) {
      where.id = { lt: validated.cursor };
    }

    // ソート順
    let orderBy: any = { createdAt: "desc" };
    switch (validated.sortBy) {
      case "oldest":
        orderBy = { createdAt: "asc" };
        break;
      case "price_asc":
        orderBy = { price: "asc" };
        break;
      case "price_desc":
        orderBy = { price: "desc" };
        break;
    }

    const products = await prisma.product.findMany({
      where,
      take: validated.limit,
      orderBy,
      include: {
        reviews: {
          select: { rating: true },
        },
        categories: {
          include: { category: true },
        },
        tags: {
          include: { tag: true },
        },
      },
    });

    // 平均評価を計算してフィルター
    let filteredProducts = products.map((product: any) => {
      const averageRating =
        product.reviews.length > 0
          ? product.reviews.reduce((sum: number, r: { rating: number }) => sum + r.rating, 0) /
            product.reviews.length
          : 0;

      return {
        ...product,
        averageRating,
        reviewCount: product.reviews.length,
      };
    });

    // 評価フィルター
    if (validated.minRating) {
      filteredProducts = filteredProducts.filter(
        (p: any) => p.averageRating >= validated.minRating!
      );
    }

    // 評価順ソート
    if (validated.sortBy === "rating") {
      filteredProducts.sort((a: any, b: any) => b.averageRating - a.averageRating);
    } else if (validated.sortBy === "popular") {
      filteredProducts.sort((a: any, b: any) => b.reviewCount - a.reviewCount);
    }

    logger.info({ filters: validated }, "Products searched");

    return { success: true, data: filteredProducts };
  } catch (error) {
    logger.error({ error }, "Failed to search products");
    return { success: false, error: "商品検索に失敗しました", code: ERROR_CODES.INTERNAL_ERROR };
  }
}
