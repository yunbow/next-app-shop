"use server";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logger, logSecurityEvent } from "@/lib/logger";
import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/lib/types/action-result";
import {
  CreateProductSchema,
  UpdateProductSchema,
  type CreateProductInput,
  type UpdateProductInput,
} from "../schema/product-schema";

export async function createProduct(
  input: CreateProductInput
): Promise<ActionResult<{ id: string }>> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized" };
    }

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { isAdmin: true },
    });

    if (!user?.isAdmin) {
      logSecurityEvent("UNAUTHORIZED_ACCESS", {
        userId: session.user.id,
        action: "create_product",
      });
      return { success: false, error: "Admin access required" };
    }

    const validated = CreateProductSchema.parse(input);

    const product = await prisma.product.create({
      data: {
        name: validated.name,
        description: validated.description,
        price: validated.price,
        stock: validated.stock,
        imageUrl: validated.imageUrl,
      },
    });

    logger.info({ productId: product.id, userId: session.user.id }, "Product created");
    revalidatePath("/products");

    return { success: true, data: { id: product.id } };
  } catch (error) {
    logger.error({ error }, "Failed to create product");
    return { success: false, error: "Failed to create product" };
  }
}

export async function updateProduct(input: UpdateProductInput): Promise<ActionResult> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized" };
    }

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { isAdmin: true },
    });

    if (!user?.isAdmin) {
      logSecurityEvent("UNAUTHORIZED_ACCESS", {
        userId: session.user.id,
        action: "update_product",
      });
      return { success: false, error: "Admin access required" };
    }

    const validated = UpdateProductSchema.parse(input);

    const product = await prisma.product.findUnique({
      where: { id: validated.id },
      select: { id: true },
    });

    if (!product) {
      return { success: false, error: "Product not found" };
    }

    await prisma.product.update({
      where: { id: validated.id },
      data: {
        ...(validated.name && { name: validated.name }),
        ...(validated.description && { description: validated.description }),
        ...(validated.price !== undefined && { price: validated.price }),
        ...(validated.stock !== undefined && { stock: validated.stock }),
        ...(validated.imageUrl !== undefined && { imageUrl: validated.imageUrl }),
      },
    });

    logger.info({ productId: validated.id, userId: session.user.id }, "Product updated");
    revalidatePath("/products");

    return { success: true, data: undefined };
  } catch (error) {
    logger.error({ error }, "Failed to update product");
    return { success: false, error: "Failed to update product" };
  }
}

export async function deleteProduct(id: string): Promise<ActionResult> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized" };
    }

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { isAdmin: true },
    });

    if (!user?.isAdmin) {
      logSecurityEvent("UNAUTHORIZED_ACCESS", {
        userId: session.user.id,
        action: "delete_product",
      });
      return { success: false, error: "Admin access required" };
    }

    const product = await prisma.product.findUnique({
      where: { id },
      select: { id: true },
    });

    if (!product) {
      return { success: false, error: "Product not found" };
    }

    await prisma.product.delete({ where: { id } });

    logger.info({ productId: id, userId: session.user.id }, "Product deleted");
    revalidatePath("/products");

    return { success: true, data: undefined };
  } catch (error) {
    logger.error({ error }, "Failed to delete product");
    return { success: false, error: "Failed to delete product" };
  }
}
