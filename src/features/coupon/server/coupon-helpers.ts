import { Prisma } from "@prisma/client";

/**
 * クーポンサブシステムの内部ヘルパー。
 *
 * Why: 本ファイルは "use server" を持たないため、同一プロセス内からのみ参照される。
 * トランザクション受け取り版のクーポン適用処理を置き、
 * 注文作成 API からも coupon-actions.ts からも同じ原子処理を使えるようにする。
 */

export type ApplyCouponFailure =
  | "ORDER_NOT_FOUND"
  | "ORDER_NOT_OWNED"
  | "ORDER_NOT_PENDING"
  | "ORDER_HAS_COUPON"
  | "COUPON_NOT_FOUND"
  | "COUPON_INACTIVE"
  | "COUPON_NOT_STARTED"
  | "COUPON_EXPIRED"
  | "COUPON_LIMIT_REACHED"
  | "COUPON_MIN_AMOUNT";

export class ApplyCouponError extends Error {
  constructor(public readonly reason: ApplyCouponFailure, public readonly detail?: string) {
    super(reason);
    this.name = "ApplyCouponError";
  }
}

/**
 * TX 対応のクーポン適用処理。
 *
 * 原子的に以下をまとめて実行する：
 *   1. Order の所有権確認（userId 一致）
 *   2. Order.status === "pending" 確認
 *   3. Order.couponId 未設定確認
 *   4. Coupon 取得＋有効期限・使用回数・最低購入金額チェック
 *   5. 割引額計算（fixed / percentage、max_discount cap 込み）
 *   6. Coupon.usageCount を atomic increment（usageLimit 超過は race で失敗させるため二重ガード）
 *   7. CouponUsage 行を作成
 *   8. Order を update: couponId, discount（累積加算）, totalAmount から discount を控除
 *
 * 失敗時は ApplyCouponError を throw して呼び出し側 TX をロールバックさせる。
 * 返り値は適用された割引額（free_shipping の場合は 0）。
 */
export async function applyCouponInTx(
  tx: Prisma.TransactionClient,
  params: { userId: string; orderId: string; code: string }
): Promise<{ discount: number; couponId: string; type: string }> {
  const order = await tx.order.findUnique({
    where: { id: params.orderId },
    select: { userId: true, status: true, couponId: true, totalAmount: true },
  });
  if (!order) throw new ApplyCouponError("ORDER_NOT_FOUND");
  if (order.userId !== params.userId) throw new ApplyCouponError("ORDER_NOT_OWNED");
  if (order.status !== "pending") throw new ApplyCouponError("ORDER_NOT_PENDING");
  if (order.couponId) throw new ApplyCouponError("ORDER_HAS_COUPON");

  const coupon = await tx.coupon.findUnique({
    where: { code: params.code },
  });
  if (!coupon) throw new ApplyCouponError("COUPON_NOT_FOUND");

  if (!coupon.isActive) throw new ApplyCouponError("COUPON_INACTIVE");
  const now = new Date();
  if (now < coupon.startDate) throw new ApplyCouponError("COUPON_NOT_STARTED");
  if (now > coupon.endDate) throw new ApplyCouponError("COUPON_EXPIRED");
  if (coupon.usageLimit !== null && coupon.usageCount >= coupon.usageLimit) {
    throw new ApplyCouponError("COUPON_LIMIT_REACHED");
  }
  if (coupon.minAmount !== null && order.totalAmount < coupon.minAmount) {
    throw new ApplyCouponError("COUPON_MIN_AMOUNT", `${coupon.minAmount}`);
  }

  // 割引額計算
  let discount = 0;
  if (coupon.type === "fixed") {
    discount = Math.min(coupon.value, order.totalAmount);
  } else if (coupon.type === "percentage") {
    discount = order.totalAmount * (coupon.value / 100);
    if (coupon.maxDiscount !== null && discount > coupon.maxDiscount) {
      discount = coupon.maxDiscount;
    }
    discount = Math.min(discount, order.totalAmount);
  }
  // free_shipping は送料モデル未実装のため今は 0。実装時はここで配送料を 0 にする。

  // Coupon.usageCount を atomic increment。
  // usageLimit がある場合、updateMany + where 句の race-safe 更新でカウンタ超過を防ぐ。
  if (coupon.usageLimit !== null) {
    const updated = await tx.coupon.updateMany({
      where: { id: coupon.id, usageCount: { lt: coupon.usageLimit } },
      data: { usageCount: { increment: 1 } },
    });
    if (updated.count === 0) {
      throw new ApplyCouponError("COUPON_LIMIT_REACHED");
    }
  } else {
    await tx.coupon.update({
      where: { id: coupon.id },
      data: { usageCount: { increment: 1 } },
    });
  }

  await tx.couponUsage.create({
    data: {
      userId: params.userId,
      couponId: coupon.id,
      orderId: params.orderId,
      discount,
    },
  });

  await tx.order.update({
    where: { id: params.orderId },
    data: {
      couponId: coupon.id,
      discount: { increment: discount },
      totalAmount: { decrement: discount },
    },
  });

  return { discount, couponId: coupon.id, type: coupon.type };
}
