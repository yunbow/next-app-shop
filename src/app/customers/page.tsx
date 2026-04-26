import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { CustomersContent } from "@/features/customer/components/CustomersContent";

export const metadata = { title: "顧客管理 | Shop" };

export default async function CustomersPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const customers = await prisma.user.findMany({
    select: {
      id: true,
      name: true,
      email: true,
      image: true,
      createdAt: true,
      _count: { select: { orders: true, reviews: true } },
      orders: {
        select: { totalAmount: true },
      },
    },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  const customersWithTotal = customers.map((c) => ({
    id: c.id,
    name: c.name,
    email: c.email,
    image: c.image,
    createdAt: c.createdAt,
    orderCount: c._count.orders,
    reviewCount: c._count.reviews,
    totalSpent: c.orders.reduce((sum, o) => sum + o.totalAmount, 0),
  }));

  return (
    <div className="container max-w-4xl py-6">
      <CustomersContent customers={customersWithTotal} />
    </div>
  );
}
