import "server-only";
import { prisma } from "@/lib/prisma";
import { logger } from "@/lib/logger";

/**
 * 商品をウィッシュリストに登録しているPremiumユーザーを取得する内部ヘルパー。
 */
async function getPremiumWishlistUserIds(productId: string): Promise<string[]> {
  const items = await prisma.wishlistItem.findMany({
    where: {
      productId,
      user: {
        subscription: {
          plan: "premium",
          status: "active",
        },
      },
    },
    select: { userId: true },
  });
  return items.map((i) => i.userId);
}

/**
 * 価格下落時にPremiumユーザーへ通知を送信する。
 * 商品価格を更新するAPIルートから呼び出す。
 */
export async function notifyPriceDrop(
  productId: string,
  productName: string,
  oldPrice: number,
  newPrice: number,
): Promise<void> {
  const userIds = await getPremiumWishlistUserIds(productId);
  if (userIds.length === 0) return;

  const discount = Math.round(((oldPrice - newPrice) / oldPrice) * 100);
  await prisma.notification.createMany({
    data: userIds.map((userId) => ({
      userId,
      type: "price_drop",
      title: "ウィッシュリストの商品が値下がりしました",
      message: `「${productName}」が¥${oldPrice.toLocaleString()} → ¥${newPrice.toLocaleString()}（${discount}%OFF）になりました。`,
      productId,
    })),
    skipDuplicates: true,
  });
  logger.info({ productId, userCount: userIds.length, oldPrice, newPrice }, "Price drop notifications sent");
}

/**
 * 在庫復活時にPremiumユーザーへ通知を送信する。
 * 商品在庫を更新するAPIルートから呼び出す。
 */
export async function notifyBackInStock(
  productId: string,
  productName: string,
): Promise<void> {
  const userIds = await getPremiumWishlistUserIds(productId);
  if (userIds.length === 0) return;

  await prisma.notification.createMany({
    data: userIds.map((userId) => ({
      userId,
      type: "back_in_stock",
      title: "ウィッシュリストの商品が入荷しました",
      message: `「${productName}」の在庫が復活しました。お早めにご購入ください。`,
      productId,
    })),
    skipDuplicates: true,
  });
  logger.info({ productId, userCount: userIds.length }, "Back-in-stock notifications sent");
}
