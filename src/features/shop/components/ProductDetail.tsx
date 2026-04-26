"use client";

import { useState, useTransition } from "react";
import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ChevronLeft, ShoppingCart, Star } from "lucide-react";
import { formatPrice } from "@/lib/utils";
import { addToCartAction } from "@/features/cart/server/cart-actions";
import { toast } from "sonner";

type Review = {
  id: string;
  rating: number;
  comment: string;
  createdAt: Date;
  user: { id: string; name: string | null };
};

type Product = {
  id: string;
  name: string;
  description: string;
  price: number;
  stock: number;
  imageUrl: string | null;
  categories: { category: { id: string; name: string } }[];
  reviews: Review[];
};

export function ProductDetail({ product }: { product: Product }) {
  const [quantity, setQuantity] = useState(1);
  const [isPending, startTransition] = useTransition();

  const avgRating =
    product.reviews.length > 0
      ? product.reviews.reduce((sum, r) => sum + r.rating, 0) / product.reviews.length
      : null;

  const handleAddToCart = () => {
    startTransition(async () => {
      const result = await addToCartAction(product.id, quantity);
      if (result.success) {
        toast.success(`カートに追加しました（${quantity}点）`);
      } else {
        toast.error(result.error);
      }
    });
  };

  return (
    <div>
      <Link
        href="/shop"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-4"
      >
        <ChevronLeft className="h-4 w-4" />
        ショップに戻る
      </Link>

      <div className="grid md:grid-cols-2 gap-8">
        <div className="aspect-video md:aspect-square bg-muted rounded-lg relative overflow-hidden flex items-center justify-center text-muted-foreground">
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

        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap gap-1">
            {product.categories.map(({ category }) => (
              <Badge key={category.id} variant="secondary">
                {category.name}
              </Badge>
            ))}
          </div>

          <h1 className="text-2xl font-bold">{product.name}</h1>

          {avgRating !== null && (
            <div className="flex items-center gap-1 text-sm">
              <Star className="h-4 w-4 fill-yellow-400 text-yellow-400" />
              <span className="font-medium">{avgRating.toFixed(1)}</span>
              <span className="text-muted-foreground">({product.reviews.length} レビュー)</span>
            </div>
          )}

          <p className="text-3xl font-bold">{formatPrice(product.price)}</p>

          <p className="text-muted-foreground">{product.description}</p>

          <p className="text-sm text-muted-foreground">在庫: {product.stock}点</p>

          {product.stock > 0 ? (
            <div className="flex items-center gap-3">
              <div className="flex items-center border rounded-md">
                <button
                  className="px-3 py-2 hover:bg-muted transition-colors"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  disabled={quantity <= 1}
                >
                  −
                </button>
                <span className="px-4 py-2 min-w-[3rem] text-center">{quantity}</span>
                <button
                  className="px-3 py-2 hover:bg-muted transition-colors"
                  onClick={() => setQuantity((q) => Math.min(product.stock, q + 1))}
                  disabled={quantity >= product.stock}
                >
                  ＋
                </button>
              </div>
              <Button onClick={handleAddToCart} disabled={isPending} className="flex-1 gap-2">
                <ShoppingCart className="h-4 w-4" />
                {isPending ? "追加中..." : "カートに追加"}
              </Button>
            </div>
          ) : (
            <p className="text-destructive font-medium">在庫切れ</p>
          )}
        </div>
      </div>

      {product.reviews.length > 0 && (
        <section className="mt-10">
          <h2 className="text-lg font-semibold mb-4">レビュー</h2>
          <div className="space-y-4">
            {product.reviews.map((review) => (
              <div key={review.id} className="border rounded-lg p-4">
                <div className="flex items-center gap-2 mb-2">
                  <div className="flex">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        className={`h-4 w-4 ${
                          i < review.rating
                            ? "fill-yellow-400 text-yellow-400"
                            : "text-muted-foreground"
                        }`}
                      />
                    ))}
                  </div>
                  <Link
                    href={`/users/${review.user.id}`}
                    className="text-sm font-medium hover:underline"
                  >
                    {review.user.name ?? "匿名"}
                  </Link>
                  <span className="text-xs text-muted-foreground ml-auto">
                    {new Date(review.createdAt).toLocaleDateString("ja-JP")}
                  </span>
                </div>
                <p className="text-sm">{review.comment}</p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
