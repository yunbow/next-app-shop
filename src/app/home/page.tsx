import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { HomeContent } from "@/features/home/components/HomeContent";

export const metadata = { title: "ホーム | Shop" };

export default async function HomePage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const [
    totalProducts,
    totalOrders,
    monthOrders,
    recentOrders,
    lowStockProducts,
  ] = await Promise.all([
    prisma.product.count(),
    prisma.order.count(),
    prisma.order.findMany({
      where: { createdAt: { gte: monthStart } },
      select: { totalAmount: true },
    }),
    prisma.order.findMany({
      select: {
        id: true,
        status: true,
        totalAmount: true,
        createdAt: true,
        user: { select: { name: true, email: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
    prisma.product.findMany({
      where: { stock: { lte: 5 } },
      select: { id: true, name: true, stock: true, price: true },
      orderBy: { stock: "asc" },
      take: 5,
    }),
  ]);

  const monthRevenue = monthOrders.reduce((sum, o) => sum + o.totalAmount, 0);

  return (
    <div className="container max-w-4xl py-6">
      <HomeContent
        userName={session.user.name || ""}
        totalProducts={totalProducts}
        totalOrders={totalOrders}
        monthRevenue={monthRevenue}
        monthOrderCount={monthOrders.length}
        recentOrders={recentOrders}
        lowStockProducts={lowStockProducts}
      />
    </div>
  );
}
