import { Prisma } from "@prisma/client";

/**
 * 在庫変動の原子処理ヘルパー。
 *
 * Why: `prisma.product.update({ where: { id }, data: { stock: { decrement } } })` は
 * SQL 的に `UPDATE stock = stock - N WHERE id = ?` となり、stock < N でも成功して
 * 負値にラップする。read-then-update で事前チェックしても両者の間で race する。
 * 本ヘルパーは `updateMany + where: { stock: { gte: qty } }` による単一文 atomic な
 * 条件付き update で、「在庫があるときだけ減らす」を race-free に実現する。
 * version 列を足す正式な OCC は不要（在庫減算の単一目的では条件付き update で十分）。
 *
 * 呼び出し側は `$transaction` クライアントを渡し、注文作成やキャンセルと同じ TX
 * に在庫変動を収めること。失敗時は Error を throw して全体ロールバックさせる。
 */

export type StockItem = { productId: string; quantity: number };

export class InsufficientStockError extends Error {
  constructor(public readonly productId: string) {
    super("INSUFFICIENT_STOCK");
    this.name = "InsufficientStockError";
  }
}

export class ProductNotFoundError extends Error {
  constructor(public readonly productId: string) {
    super("PRODUCT_NOT_FOUND");
    this.name = "ProductNotFoundError";
  }
}

/**
 * 指定アイテム群の在庫を原子的に減算する。
 * 一つでも在庫不足 / 存在しない商品があれば例外で TX をロールバックさせる。
 */
export async function decrementStockInTx(
  tx: Prisma.TransactionClient,
  items: StockItem[]
): Promise<void> {
  for (const item of items) {
    const result = await tx.product.updateMany({
      where: { id: item.productId, stock: { gte: item.quantity } },
      data: { stock: { decrement: item.quantity } },
    });
    if (result.count === 0) {
      // 0 件更新の原因は「商品不在」か「在庫不足」のどちらか。エラーコード分離のため二次クエリで区別。
      const product = await tx.product.findUnique({
        where: { id: item.productId },
        select: { id: true },
      });
      if (!product) throw new ProductNotFoundError(item.productId);
      throw new InsufficientStockError(item.productId);
    }
  }
}

/**
 * 指定アイテム群の在庫を復元（加算）する。
 * 注文キャンセル時に OrderItem の quantity を Product.stock に戻すのに使う。
 *
 * `updateMany` を使う理由：対象 product が削除済みの場合でも例外にせず no-op にする
 * （`OrderItem.product` は `onDelete: Cascade` なので通常は存在するはずだが、
 *  将来的に Cascade が SetNull に変わったり、別経路で削除される可能性を考慮した防御）。
 */
export async function restoreStockInTx(
  tx: Prisma.TransactionClient,
  items: StockItem[]
): Promise<void> {
  for (const item of items) {
    await tx.product.updateMany({
      where: { id: item.productId },
      data: { stock: { increment: item.quantity } },
    });
  }
}
