import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ProductsContent } from "@/features/product/components/ProductsContent";

export const metadata = { title: "商品管理 | Shop" };

export default async function ProductsPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const products = await prisma.product.findMany({
    select: {
      id: true,
      name: true,
      description: true,
      price: true,
      stock: true,
      imageUrl: true,
      createdAt: true,
      _count: { select: { reviews: true, orderItems: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="container max-w-4xl py-6">
      <ProductsContent products={products} />
    </div>
  );
}
