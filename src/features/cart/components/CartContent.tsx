"use client";

import { useState, useTransition } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Trash2, ShoppingBag } from "lucide-react";
import { formatPrice } from "@/lib/utils";
import {
  updateCartItemAction,
  removeFromCartAction,
  checkoutAction,
} from "@/features/cart/server/cart-actions";
import { toast } from "sonner";

type CartItem = {
  id: string;
  quantity: number;
  productId: string;
  product: {
    id: string;
    name: string;
    price: number;
    imageUrl: string | null;
    stock: number;
  };
};

export function CartContent({ cartItems: initialItems }: { cartItems: CartItem[] }) {
  const router = useRouter();
  const [items, setItems] = useState(initialItems);
  const [isPending, startTransition] = useTransition();
  const [isCheckingOut, setIsCheckingOut] = useState(false);

  const total = items.reduce((sum, item) => sum + item.product.price * item.quantity, 0);

  const handleQuantityChange = (itemId: string, newQuantity: number) => {
    startTransition(async () => {
      const result = await updateCartItemAction(itemId, newQuantity);
      if (result.success) {
        if (newQuantity < 1) {
          setItems((prev) => prev.filter((i) => i.id !== itemId));
        } else {
          setItems((prev) =>
            prev.map((i) => (i.id === itemId ? { ...i, quantity: newQuantity } : i))
          );
        }
      } else {
        toast.error(result.error);
      }
    });
  };

  const handleRemove = (itemId: string) => {
    startTransition(async () => {
      const result = await removeFromCartAction(itemId);
      if (result.success) {
        setItems((prev) => prev.filter((i) => i.id !== itemId));
        toast.success("カートから削除しました");
      } else {
        toast.error(result.error);
      }
    });
  };

  const handleCheckout = () => {
    setIsCheckingOut(true);
    startTransition(async () => {
      const result = await checkoutAction();
      setIsCheckingOut(false);
      if (result.success) {
        setItems([]);
        toast.success("注文を確定しました");
        router.push("/orders");
      } else {
        toast.error(result.error);
      }
    });
  };

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-4">
        <ShoppingBag className="h-16 w-16 text-muted-foreground" />
        <p className="text-muted-foreground">カートに商品がありません</p>
        <Button asChild>
          <Link href="/shop">ショップへ</Link>
        </Button>
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">カート</h1>

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-3">
          {items.map((item) => (
            <div key={item.id} className="flex gap-4 border rounded-lg p-4">
              <div className="w-20 h-20 bg-muted rounded flex-shrink-0 flex items-center justify-center text-xs text-muted-foreground overflow-hidden">
                {item.product.imageUrl ? (
                  <Image
                    src={item.product.imageUrl}
                    alt={item.product.name}
                    width={80}
                    height={80}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  "画像なし"
                )}
              </div>

              <div className="flex-1 min-w-0">
                <Link
                  href={`/shop/${item.product.id}`}
                  className="font-medium hover:underline line-clamp-2"
                >
                  {item.product.name}
                </Link>
                <p className="text-sm font-bold mt-1">{formatPrice(item.product.price)}</p>

                <div className="flex items-center gap-2 mt-2">
                  <div className="flex items-center border rounded-md">
                    <button
                      className="px-2 py-1 text-sm hover:bg-muted transition-colors disabled:opacity-50"
                      onClick={() => handleQuantityChange(item.id, item.quantity - 1)}
                      disabled={isPending || item.quantity <= 1}
                    >
                      −
                    </button>
                    <span className="px-3 py-1 text-sm min-w-[2.5rem] text-center">
                      {item.quantity}
                    </span>
                    <button
                      className="px-2 py-1 text-sm hover:bg-muted transition-colors disabled:opacity-50"
                      onClick={() => handleQuantityChange(item.id, item.quantity + 1)}
                      disabled={isPending || item.quantity >= item.product.stock}
                    >
                      ＋
                    </button>
                  </div>
                  <button
                    onClick={() => handleRemove(item.id)}
                    disabled={isPending}
                    className="text-muted-foreground hover:text-destructive transition-colors disabled:opacity-50"
                    aria-label="削除"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="text-right flex-shrink-0">
                <p className="font-bold">{formatPrice(item.product.price * item.quantity)}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="border rounded-lg p-4 h-fit space-y-4">
          <h2 className="font-semibold text-lg">注文サマリー</h2>
          <div className="flex justify-between text-sm">
            <span>小計</span>
            <span>{formatPrice(total)}</span>
          </div>
          <div className="border-t pt-3 flex justify-between font-bold">
            <span>合計</span>
            <span>{formatPrice(total)}</span>
          </div>
          <Button
            className="w-full"
            onClick={handleCheckout}
            disabled={isPending || isCheckingOut}
          >
            {isCheckingOut ? "処理中..." : "注文を確定する"}
          </Button>
          <Button variant="outline" className="w-full" asChild>
            <Link href="/shop">ショッピングを続ける</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
