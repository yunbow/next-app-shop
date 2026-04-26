import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logger } from "@/lib/logger";
import {
  withRequestContext,
  setRequestUserId,
} from "@/lib/request-context";
import { checkRateLimit, RATE_LIMIT_PRESETS } from "@/lib/rate-limit";
import { getOrders } from "@/features/order/services/order.service";
import {
  earnPointsInTx,
  updateMembershipTier,
  calculateEarnedPoints,
} from "@/features/point/server/point-helpers";
import {
  decrementStockInTx,
  InsufficientStockError,
  ProductNotFoundError,
} from "@/features/product/server/stock-helpers";

export async function GET() {
  return withRequestContext(async () => {
    try {
      const session = await auth();
      if (!session?.user?.id) {
        return NextResponse.json({ error: "認証が必要です" }, { status: 401 });
      }
      setRequestUserId(session.user.id);

      const orders = await getOrders(session.user.id);
      return NextResponse.json(orders);
    } catch (error) {
      logger.error({ err: error }, "Failed to fetch orders");
      return NextResponse.json(
        { error: "注文の取得に失敗しました" },
        { status: 500 },
      );
    }
  });
}

export async function POST() {
  return withRequestContext(async () => {
    try {
      const session = await auth();
      if (!session?.user?.id) {
        return NextResponse.json({ error: "認証が必要です" }, { status: 401 });
      }
      setRequestUserId(session.user.id);

      // 連打・再送による重複注文を抑止（決済系は STRICT = 5req/min）。
      const rateLimitResult = await checkRateLimit(
        `orders:create:${session.user.id}`,
        RATE_LIMIT_PRESETS.STRICT,
      );
      if (!rateLimitResult.success) {
        return NextResponse.json(
          {
            error:
              "リクエスト制限に達しました。しばらく待ってから再試行してください",
          },
          { status: 429 },
        );
      }

      // カート読み取り → Order 作成 → カートクリア → ポイント付与を単一トランザクションに収める。
      // これにより並列 POST が両方とも「カートに商品あり」を見て二重 Order を作る race を塞ぎ、
      // かつ Order.pointsEarned と PointTransaction / UserPoint の集計値が必ず一致する。
      const userId = session.user.id;
      logger.info({ userId }, "Order TX begin");
      const order = await prisma.$transaction(async (tx) => {
        const cartItems = await tx.cartItem.findMany({
          where: { userId },
          include: {
            product: {
              select: {
                id: true,
                name: true,
                price: true,
                imageUrl: true,
                stock: true,
              },
            },
          },
        });
        if (cartItems.length === 0) {
          throw new EmptyCartError();
        }
        const totalAmount = cartItems.reduce(
          (sum, item) => sum + item.product.price * item.quantity,
          0,
        );

        // 在庫減算を Order 作成前に TX 内で実行。条件付き updateMany によって
        // 並列 POST が同じ在庫を奪い合う race を封じる。1 商品でも在庫不足なら
        // TX 全体がロールバックされ、Order・cartItem・points いずれも書き込まれない。
        await decrementStockInTx(
          tx,
          cartItems.map((item) => ({
            productId: item.productId,
            quantity: item.quantity,
          })),
        );

        const created = await tx.order.create({
          data: {
            userId,
            totalAmount,
            status: "pending",
            items: {
              create: cartItems.map((item) => ({
                productId: item.productId,
                quantity: item.quantity,
                price: item.product.price,
              })),
            },
          },
          include: {
            items: { include: { product: true } },
          },
        });
        await tx.cartItem.deleteMany({ where: { userId } });

        // 注文確定時のポイント付与（100 円につき 1 pt ＋ tier multiplier）。
        // 同一 TX で UserPoint / PointTransaction / Order.pointsEarned をまとめて更新。
        const basePoints = calculateEarnedPoints(totalAmount);
        if (basePoints > 0) {
          const granted = await earnPointsInTx(tx, {
            userId,
            amount: basePoints,
            description: `注文 ${created.id} のポイント付与`,
            orderId: created.id,
          });
          await tx.order.update({
            where: { id: created.id },
            data: { pointsEarned: granted },
          });
        }

        return created;
      });

      logger.info(
        { orderId: order.id, totalAmount: order.totalAmount },
        "Order TX committed",
      );

      // 会員ランクの再計算は集計値の読み替えに過ぎず、失敗しても注文確定を巻き戻す必要はないため
      // トランザクション外で実行する。エラーはログに留めて注文作成成功レスポンスを返す。
      try {
        await updateMembershipTier(userId);
      } catch (tierError) {
        logger.warn(
          { err: tierError, userId, orderId: order.id },
          "Membership tier recalculation failed (non-fatal)",
        );
      }

      return NextResponse.json(order);
    } catch (error) {
      if (error instanceof EmptyCartError) {
        return NextResponse.json({ error: "カートが空です" }, { status: 400 });
      }
      if (error instanceof InsufficientStockError) {
        logger.warn(
          { productId: error.productId },
          "Order rejected: insufficient stock",
        );
        return NextResponse.json(
          { error: "在庫が不足しています", productId: error.productId },
          { status: 409 },
        );
      }
      if (error instanceof ProductNotFoundError) {
        logger.warn(
          { productId: error.productId },
          "Order rejected: product not found",
        );
        return NextResponse.json(
          { error: "商品が見つかりません", productId: error.productId },
          { status: 400 },
        );
      }
      logger.error({ err: error }, "Failed to create order");
      return NextResponse.json(
        { error: "注文の作成に失敗しました" },
        { status: 500 },
      );
    }
  });
}

class EmptyCartError extends Error {
  constructor() {
    super("EMPTY_CART");
    this.name = "EmptyCartError";
  }
}
