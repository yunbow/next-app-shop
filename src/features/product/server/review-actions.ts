"use server";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logger } from "@/lib/logger";
import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/lib/types/action-result";
import {
  CreateReviewSchema,
  type CreateReviewInput,
} from "../schema/product-schema";

export async function createReview(
  input: CreateReviewInput
): Promise<ActionResult<{ id: string }>> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized" };
    }

    const validated = CreateReviewSchema.parse(input);

    const product = await prisma.product.findUnique({
      where: { id: validated.productId },
      select: { id: true },
    });

    if (!product) {
      return { success: false, error: "Product not found" };
    }

    const review = await prisma.review.upsert({
      where: {
        userId_productId: {
          userId: session.user.id,
          productId: validated.productId,
        },
      },
      create: {
        rating: validated.rating,
        comment: validated.comment,
        productId: validated.productId,
        userId: session.user.id,
      },
      update: {
        rating: validated.rating,
        comment: validated.comment,
      },
    });

    logger.info({ reviewId: review.id, userId: session.user.id }, "Review created/updated");
    revalidatePath(`/products/${validated.productId}`);

    return { success: true, data: { id: review.id } };
  } catch (error) {
    logger.error({ error }, "Failed to create review");
    return { success: false, error: "Failed to create review" };
  }
}
