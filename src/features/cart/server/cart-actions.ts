"use server";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logger } from "@/lib/logger";
import { withRequestContext, setRequestUserId } from "@/lib/request-context";
import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/lib/types/action-result";
import {
  addToCart,
  removeFromCart,
  updateCartItemQuantity,
  getCartItems,
  clearCart,
} from "../services/cart.service";
import {
  createOrderFromCart,
  CheckoutInsufficientStockError,
  CheckoutProductNotFoundError,
} from "../services/checkout.service";

export async function addToCartAction(
  productId: string,
  quantity = 1
): Promise<ActionResult> {
  return withRequestContext(async () => {
    try {
      const session = await auth();
      if (!session?.user?.id) return { success: false, error: "Unauthorized" };
      setRequestUserId(session.user.id);

      const product = await prisma.product.findUnique({
        where: { id: productId },
        select: { stock: true },
      });
      if (!product) return { success: false, error: "商品が見つかりません" };
      if (product.stock === 0) return { success: false, error: "在庫がありません" };

      await addToCart(session.user.id, productId, quantity);
      revalidatePath("/cart");
      return { success: true, data: undefined };
    } catch (error) {
      logger.error({ err: error }, "Failed to add to cart");
      return { success: false, error: "カートへの追加に失敗しました" };
    }
  });
}

export async function removeFromCartAction(itemId: string): Promise<ActionResult> {
  return withRequestContext(async () => {
    try {
      const session = await auth();
      if (!session?.user?.id) return { success: false, error: "Unauthorized" };
      setRequestUserId(session.user.id);

      await removeFromCart(itemId);
      revalidatePath("/cart");
      return { success: true, data: undefined };
    } catch (error) {
      logger.error({ err: error }, "Failed to remove from cart");
      return { success: false, error: "カートからの削除に失敗しました" };
    }
  });
}

export async function updateCartItemAction(
  itemId: string,
  quantity: number
): Promise<ActionResult> {
  return withRequestContext(async () => {
    try {
      const session = await auth();
      if (!session?.user?.id) return { success: false, error: "Unauthorized" };
      setRequestUserId(session.user.id);

      if (quantity < 1) {
        await removeFromCart(itemId);
      } else {
        await updateCartItemQuantity(itemId, quantity);
      }
      revalidatePath("/cart");
      return { success: true, data: undefined };
    } catch (error) {
      logger.error({ err: error }, "Failed to update cart item");
      return { success: false, error: "カートの更新に失敗しました" };
    }
  });
}

export async function checkoutAction(): Promise<ActionResult<{ orderId: string }>> {
  return withRequestContext(async () => {
    try {
      const session = await auth();
      if (!session?.user?.id) return { success: false, error: "Unauthorized" };
      setRequestUserId(session.user.id);

      const cartItems = await getCartItems(session.user.id);
      if (cartItems.length === 0) {
        return { success: false, error: "カートが空です" };
      }

      const order = await createOrderFromCart(
        session.user.id,
        cartItems.map((item) => ({ productId: item.productId, quantity: item.quantity }))
      );

      await clearCart(session.user.id);
      revalidatePath("/cart");
      revalidatePath("/orders");

      return { success: true, data: { orderId: order.id } };
    } catch (error) {
      if (error instanceof CheckoutInsufficientStockError) {
        return { success: false, error: `商品の在庫が不足しています: ${error.productId}` };
      }
      if (error instanceof CheckoutProductNotFoundError) {
        return { success: false, error: `商品が見つかりません: ${error.productId}` };
      }
      logger.error({ err: error }, "Checkout failed");
      return { success: false, error: "注文の確定に失敗しました" };
    }
  });
}
