import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logger } from "@/lib/logger";
import { withRequestContext, setRequestUserId } from "@/lib/request-context";
import { notifyPriceDrop, notifyBackInStock } from "@/features/notification/server/product-notification-helpers";
import { z } from "zod";

const PatchBodySchema = z.object({
  price: z.number().positive().optional(),
  stock: z.number().int().min(0).optional(),
}).refine((v) => v.price !== undefined || v.stock !== undefined, {
  message: "price または stock のいずれかが必要です",
});

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  return withRequestContext(async () => {
    try {
      const session = await auth();
      if (!session?.user?.id) {
        return NextResponse.json({ error: "認証が必要です" }, { status: 401 });
      }
      if (!session.user.isAdmin) {
        return NextResponse.json({ error: "管理者権限が必要です" }, { status: 403 });
      }
      setRequestUserId(session.user.id);

      const { id } = await params;
      const body = await request.json();
      const parsed = PatchBodySchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: parsed.error.flatten().formErrors[0] ?? "入力が不正です" }, { status: 400 });
      }
      const { price: newPrice, stock: newStock } = parsed.data;

      const product = await prisma.product.findUnique({
        where: { id },
        select: { id: true, name: true, price: true, stock: true },
      });
      if (!product) {
        return NextResponse.json({ error: "商品が見つかりません" }, { status: 404 });
      }

      const updated = await prisma.product.update({
        where: { id },
        data: {
          ...(newPrice !== undefined && { price: newPrice }),
          ...(newStock !== undefined && { stock: newStock }),
        },
      });

      // 価格下落通知: Premiumユーザーのウィッシュリストへ非同期送信（失敗しても更新は成功扱い）
      if (newPrice !== undefined && newPrice < product.price) {
        notifyPriceDrop(id, product.name, product.price, newPrice).catch((err) =>
          logger.warn({ err, productId: id }, "Price drop notification failed (non-fatal)"),
        );
      }

      // 在庫復活通知: 在庫が0→正に変わったときにPremiumユーザーへ非同期送信
      if (newStock !== undefined && newStock > 0 && product.stock === 0) {
        notifyBackInStock(id, product.name).catch((err) =>
          logger.warn({ err, productId: id }, "Back-in-stock notification failed (non-fatal)"),
        );
      }

      logger.info({ productId: id, changes: parsed.data }, "Product updated by admin");
      return NextResponse.json(updated);
    } catch (error) {
      logger.error({ err: error }, "Failed to update product");
      return NextResponse.json({ error: "商品の更新に失敗しました" }, { status: 500 });
    }
  });
}
