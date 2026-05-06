import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ShopContent } from "@/features/shop/components/ShopContent";

export const metadata = { title: "ショップ | Shop" };

export default async function ShopPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const [products, categories] = await Promise.all([
    prisma.product.findMany({
      where: { stock: { gt: 0 } },
      select: {
        id: true,
        name: true,
        description: true,
        price: true,
        stock: true,
        imageUrl: true,
        categories: {
          select: { category: { select: { id: true, name: true } } },
        },
        _count: { select: { reviews: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.category.findMany({
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <div className="pb-6">
      <ShopContent products={products} categories={categories} />
    </div>
  );
}
