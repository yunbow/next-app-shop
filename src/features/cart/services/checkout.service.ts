import { prisma } from "@/lib/prisma";

export class CheckoutInsufficientStockError extends Error {
  constructor(public readonly productId: string) {
    super("INSUFFICIENT_STOCK");
    this.name = "CheckoutInsufficientStockError";
  }
}

export class CheckoutProductNotFoundError extends Error {
  constructor(public readonly productId: string) {
    super("PRODUCT_NOT_FOUND");
    this.name = "CheckoutProductNotFoundError";
  }
}

export async function createOrderFromCart(
  userId: string,
  items: { productId: string; quantity: number }[]
): Promise<{ id: string }> {
  return prisma.$transaction(async (tx) => {
    let totalAmount = 0;
    const orderItems: { productId: string; quantity: number; price: number }[] = [];

    for (const item of items) {
      const product = await tx.product.findUnique({
        where: { id: item.productId },
        select: { price: true },
      });
      if (!product) throw new CheckoutProductNotFoundError(item.productId);
      totalAmount += product.price * item.quantity;
      orderItems.push({ productId: item.productId, quantity: item.quantity, price: product.price });
    }

    // race-free な条件付き update で在庫を原子的に減算する
    for (const item of items) {
      const result = await tx.product.updateMany({
        where: { id: item.productId, stock: { gte: item.quantity } },
        data: { stock: { decrement: item.quantity } },
      });
      if (result.count === 0) {
        const exists = await tx.product.findUnique({
          where: { id: item.productId },
          select: { id: true },
        });
        if (!exists) throw new CheckoutProductNotFoundError(item.productId);
        throw new CheckoutInsufficientStockError(item.productId);
      }
    }

    return tx.order.create({
      data: { userId, totalAmount, items: { create: orderItems } },
    });
  });
}
