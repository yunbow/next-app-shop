import { prisma } from "@/lib/prisma";
import type { ReviewInput } from "../schema";

export async function getReviewsByProduct(productId: string) {
  return prisma.review.findMany({
    where: { productId },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          image: true,
        },
      },
    },
    orderBy: {
      createdAt: "desc",
    },
  });
}

export async function createReview(userId: string, data: ReviewInput) {
  return prisma.review.create({
    data: {
      ...data,
      userId,
    },
  });
}

export async function updateReview(id: string, userId: string, data: Partial<ReviewInput>) {
  return prisma.review.update({
    where: {
      id,
      userId,
    },
    data,
  });
}

export async function deleteReview(id: string, userId: string) {
  return prisma.review.delete({
    where: {
      id,
      userId,
    },
  });
}
