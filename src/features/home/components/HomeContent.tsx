"use client";

import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { formatPrice } from "@/lib/utils";

type Props = {
  userName: string;
  totalProducts: number;
  totalOrders: number;
  monthRevenue: number;
  monthOrderCount: number;
  recentOrders: {
    id: string;
    status: string;
    totalAmount: number;
    createdAt: Date;
    user: { name: string | null; email: string };
  }[];
  lowStockProducts: {
    id: string;
    name: string;
    stock: number;
    price: number;
  }[];
};

const statusLabels: Record<string, string> = {
  pending: "保留中",
  processing: "処理中",
  shipped: "発送済",
  delivered: "配達完了",
  cancelled: "キャンセル",
};

export function HomeContent({
  userName,
  totalProducts,
  totalOrders,
  monthRevenue,
  monthOrderCount,
  recentOrders,
  lowStockProducts,
}: Props) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">
          おかえりなさい、{userName || "ゲスト"}さん
        </h1>
        <p className="text-muted-foreground">ストアの状況を確認しましょう</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">商品数</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{totalProducts}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">総注文数</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{totalOrders}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">今月の売上</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{formatPrice(monthRevenue)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">今月の注文</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{monthOrderCount}件</p>
          </CardContent>
        </Card>
      </div>

      {/* Quick Actions */}
      <div className="flex flex-wrap gap-3">
        <Link href="/products">
          <Button>商品管理</Button>
        </Link>
        <Link href="/orders">
          <Button variant="outline">注文一覧</Button>
        </Link>
        <Link href="/customers">
          <Button variant="outline">顧客一覧</Button>
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Recent Orders */}
        <div>
          <h2 className="text-lg font-semibold mb-3">最近の注文</h2>
          {recentOrders.length === 0 ? (
            <Card>
              <CardContent className="pt-6 text-center text-muted-foreground">
                注文はまだありません
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-2">
              {recentOrders.map((order) => (
                <Card key={order.id}>
                  <CardContent className="pt-3 pb-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium">
                          {order.user.name || order.user.email}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {new Date(order.createdAt).toLocaleDateString("ja-JP")}
                          {" · "}
                          <span className={
                            order.status === "delivered" ? "text-green-600" :
                            order.status === "cancelled" ? "text-red-600" :
                            "text-yellow-600"
                          }>
                            {statusLabels[order.status] || order.status}
                          </span>
                        </p>
                      </div>
                      <span className="text-sm font-medium">
                        {formatPrice(order.totalAmount)}
                      </span>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>

        {/* Low Stock */}
        <div>
          <h2 className="text-lg font-semibold mb-3">在庫不足の商品</h2>
          {lowStockProducts.length === 0 ? (
            <Card>
              <CardContent className="pt-6 text-center text-muted-foreground">
                在庫不足の商品はありません
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-2">
              {lowStockProducts.map((p) => (
                <Card key={p.id}>
                  <CardContent className="pt-3 pb-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium truncate">{p.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {formatPrice(p.price)}
                        </p>
                      </div>
                      <span className={`text-sm font-bold ${p.stock === 0 ? "text-red-600" : "text-yellow-600"}`}>
                        残り{p.stock}個
                      </span>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
