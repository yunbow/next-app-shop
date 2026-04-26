"use client";

import { useMemo, useState, useTransition } from "react";
import Image from "next/image";
import Link from "next/link";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ShoppingCart, Star } from "lucide-react";
import { formatPrice } from "@/lib/utils";
import { addToCartAction } from "@/features/cart/server/cart-actions";
import { toast } from "sonner";
import { Pagination, DEFAULT_PAGE_SIZE } from "@/components/common/Pagination";

type Category = { id: string; name: string };

type Product = {
  id: string;
  name: string;
  description: string;
  price: number;
  stock: number;
  imageUrl: string | null;
  categories: { category: Category }[];
  _count: { reviews: number };
};

type SortKey = "latest" | "price_asc" | "price_desc";

export function ShopContent({
  products,
  categories,
}: {
  products: Product[];
  categories: Category[];
}) {
  const [query, setQuery] = useState("");
  const [categoryId, setCategoryId] = useState("all");
  const [sort, setSort] = useState<SortKey>("latest");
  const [isPending, startTransition] = useTransition();
  const [addingId, setAddingId] = useState<string | null>(null);
  const [page, setPage] = useState(1);

  const filtered = useMemo(
    () =>
      products
        .filter((p) => {
          if (query) {
            const q = query.toLowerCase();
            if (!p.name.toLowerCase().includes(q) && !p.description.toLowerCase().includes(q)) {
              return false;
            }
          }
          if (categoryId !== "all") {
            if (!p.categories.some((c) => c.category.id === categoryId)) return false;
          }
          return true;
        })
        .sort((a, b) => {
          if (sort === "price_asc") return a.price - b.price;
          if (sort === "price_desc") return b.price - a.price;
          return 0;
        }),
    [products, query, categoryId, sort],
  );

  const filterKey = JSON.stringify([query, categoryId, sort]);
  const [prevFilterKey, setPrevFilterKey] = useState(filterKey);
  if (filterKey !== prevFilterKey) {
    setPrevFilterKey(filterKey);
    setPage(1);
  }
  const totalPages = Math.max(1, Math.ceil(filtered.length / DEFAULT_PAGE_SIZE));
  const currentPage = Math.min(Math.max(1, page), totalPages);
  const paged = filtered.slice((currentPage - 1) * DEFAULT_PAGE_SIZE, currentPage * DEFAULT_PAGE_SIZE);

  const handleAddToCart = (productId: string) => {
    setAddingId(productId);
    startTransition(async () => {
      const result = await addToCartAction(productId);
      setAddingId(null);
      if (result.success) {
        toast.success("カートに追加しました");
      } else {
        toast.error(result.error);
      }
    });
  };

  return (
    <div>
      <h1 className="text-2xl font-bold mb-4">ショップ</h1>

      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <Input
          placeholder="商品名で検索..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="sm:max-w-xs"
        />
        <Select value={categoryId} onValueChange={setCategoryId}>
          <SelectTrigger className="sm:w-44">
            <SelectValue placeholder="カテゴリー" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">全カテゴリー</SelectItem>
            {categories.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={sort} onValueChange={(v) => setSort(v as SortKey)}>
          <SelectTrigger className="sm:w-44">
            <SelectValue placeholder="並び替え" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="latest">新着順</SelectItem>
            <SelectItem value="price_asc">価格が安い順</SelectItem>
            <SelectItem value="price_desc">価格が高い順</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {filtered.length === 0 ? (
        <p className="text-muted-foreground text-center py-12">商品が見つかりませんでした</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {paged.map((product) => (
            <div
              key={product.id}
              className="border rounded-lg overflow-hidden flex flex-col bg-card"
            >
              <Link href={`/shop/${product.id}`} className="block">
                <div className="aspect-video bg-muted relative overflow-hidden flex items-center justify-center text-muted-foreground text-sm">
                  {product.imageUrl ? (
                    <Image
                      src={product.imageUrl}
                      alt={product.name}
                      fill
                      className="object-cover"
                    />
                  ) : (
                    "画像なし"
                  )}
                </div>
              </Link>

              <div className="p-4 flex flex-col flex-1 gap-2">
                <div className="flex flex-wrap gap-1">
                  {product.categories.map(({ category }) => (
                    <Badge key={category.id} variant="secondary" className="text-xs">
                      {category.name}
                    </Badge>
                  ))}
                </div>

                <Link href={`/shop/${product.id}`} className="hover:underline">
                  <h2 className="font-semibold line-clamp-2">{product.name}</h2>
                </Link>

                <p className="text-sm text-muted-foreground line-clamp-2 flex-1">
                  {product.description}
                </p>

                <div className="flex items-center gap-1 text-sm text-muted-foreground">
                  <Star className="h-3.5 w-3.5" />
                  <span>{product._count.reviews} レビュー</span>
                </div>

                <div className="flex items-center justify-between mt-1">
                  <span className="font-bold text-lg">{formatPrice(product.price)}</span>
                  <Button
                    size="sm"
                    onClick={() => handleAddToCart(product.id)}
                    disabled={isPending && addingId === product.id}
                  >
                    <ShoppingCart className="h-4 w-4 mr-1" />
                    カートへ
                  </Button>
                </div>

                <p className="text-xs text-muted-foreground">在庫: {product.stock}点</p>
              </div>
            </div>
          ))}
        </div>
      )}

      <Pagination currentPage={currentPage} totalPages={totalPages} onPageChange={setPage} />
    </div>
  );
}
