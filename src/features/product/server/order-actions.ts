"use server";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logger, logSecurityEvent } from "@/lib/logger";
import {
  withRequestContext,
  setRequestUserId,
} from "@/lib/request-context";
import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/lib/types/action-result";
import {
  CreateOrderSchema,
  UpdateOrderStatusSchema,
  type CreateOrderInput,
  type UpdateOrderStatusInput,
} from "../schema/product-schema";
import {
  decrementStockInTx,
  restoreStockInTx,
  InsufficientStockError,
  ProductNotFoundError,
} from "./stock-helpers";

export async function createOrder(
  input: CreateOrderInput
): Promise<ActionResult<{ id: string }>> {
  return withRequestContext(async () => {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized" };
    }
    setRequestUserId(session.user.id);

    const validated = CreateOrderSchema.parse(input);

    // 価格は TX 内で read して採用し、その直後に在庫を race-free な条件付き update で減算する。
    // read と update の間に他 TX が走っても updateMany(where stock >= qty) が atomic に
    // 成立しないだけで、在庫は負値にならない。注文作成・在庫減算は単一 TX で完結させる。
    const userId = session.user.id;
    try {
      const order = await prisma.$transaction(async (tx) => {
        let totalAmount = 0;
        const orderItems: { productId: string; quantity: number; price: number }[] = [];
        for (const item of validated.items) {
          const product = await tx.product.findUnique({
            where: { id: item.productId },
            select: { price: true },
          });
          if (!product) throw new ProductNotFoundError(item.productId);
          totalAmount += product.price * item.quantity;
          orderItems.push({
            productId: item.productId,
            quantity: item.quantity,
            price: product.price,
          });
        }

        await decrementStockInTx(tx, validated.items);

        return await tx.order.create({
          data: {
            userId,
            totalAmount,
            items: { create: orderItems },
          },
        });
      });

      logger.info({ orderId: order.id, userId }, "Order created");
      revalidatePath("/orders");
      return { success: true, data: { id: order.id } };
    } catch (txError) {
      if (txError instanceof InsufficientStockError) {
        return { success: false, error: `Insufficient stock for product ${txError.productId}` };
      }
      if (txError instanceof ProductNotFoundError) {
        return { success: false, error: `Product ${txError.productId} not found` };
      }
      throw txError;
    }
  } catch (error) {
    logger.error({ err: error }, "Failed to create order");
    return { success: false, error: "Failed to create order" };
  }
  });
}

export async function updateOrderStatus(
  input: UpdateOrderStatusInput
): Promise<ActionResult> {
  return withRequestContext(async () => {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized" };
    }
    setRequestUserId(session.user.id);

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { isAdmin: true },
    });

    if (!user?.isAdmin) {
      logSecurityEvent("UNAUTHORIZED_ACCESS", {
        userId: session.user.id,
        action: "update_order_status",
      });
      return { success: false, error: "Admin access required" };
    }

    const validated = UpdateOrderStatusSchema.parse(input);

    // status 更新と在庫復元を単一 TX で実行。
    // Why: キャンセル遷移時に OrderItem の quantity を Product.stock に戻す必要があるが、
    // 現行実装は status 書き換えだけで在庫が「消滅」し続けていた。多重キャンセル時の
    // 二重復元を避けるため、旧 status が既に cancelled だった場合は復元しない。
    await prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({
        where: { id: validated.id },
        select: {
          status: true,
          items: { select: { productId: true, quantity: true } },
        },
      });
      if (!order) {
        throw new OrderNotFoundError();
      }

      const isNewCancellation =
        validated.status === "cancelled" && order.status !== "cancelled";

      await tx.order.update({
        where: { id: validated.id },
        data: { status: validated.status },
      });

      if (isNewCancellation) {
        await restoreStockInTx(
          tx,
          order.items.map((i) => ({ productId: i.productId, quantity: i.quantity }))
        );
      }
    });

    logger.info(
      { orderId: validated.id, status: validated.status, userId: session.user.id },
      "Order status updated"
    );
    revalidatePath("/orders");

    return { success: true, data: undefined };
  } catch (error) {
    if (error instanceof OrderNotFoundError) {
      return { success: false, error: "Order not found" };
    }
    logger.error({ err: error }, "Failed to update order status");
    return { success: false, error: "Failed to update order status" };
  }
  });
}

class OrderNotFoundError extends Error {
  constructor() {
    super("ORDER_NOT_FOUND");
    this.name = "OrderNotFoundError";
  }
}
