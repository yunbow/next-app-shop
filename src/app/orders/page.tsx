import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { OrdersContent } from "@/features/order/components/OrdersContent";

export const metadata = { title: "注文管理 | Shop" };

export default async function OrdersPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  // 管理者専用画面。全顧客の注文を顧客メール込みで表示し status 遷移を操作するため、
  // 一般ユーザーの到達は PII 漏洩に直結する。updateOrderStatus 側の isAdmin チェックと整合させる。
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { isAdmin: true },
  });
  if (!user?.isAdmin) redirect("/home");

  const orders = await prisma.order.findMany({
    select: {
      id: true,
      status: true,
      totalAmount: true,
      createdAt: true,
      user: { select: { id: true, name: true, email: true } },
      items: {
        select: {
          id: true,
          quantity: true,
          price: true,
          product: { select: { id: true, name: true } },
        },
      },
    },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  return (
    <div className="container max-w-4xl py-6">
      <OrdersContent orders={orders} />
    </div>
  );
}
