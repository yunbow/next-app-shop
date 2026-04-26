"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formatPrice } from "@/lib/utils";
import { Pagination, DEFAULT_PAGE_SIZE } from "@/components/common/Pagination";

type Order = {
  id: string;
  status: string;
  totalAmount: number;
  createdAt: Date;
  items: {
    id: string;
    quantity: number;
    price: number;
    product: { id: string; name: string };
  }[];
};

const statusLabels: Record<string, string> = {
  pending: "保留中",
  processing: "処理中",
  shipped: "発送済",
  delivered: "配達完了",
  cancelled: "キャンセル",
};

const statusColors: Record<string, string> = {
  pending: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
  processing: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
  shipped: "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200",
  delivered: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  cancelled: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
};

export function OrderHistoryContent({ orders }: { orders: Order[] }) {
  const [filter, setFilter] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [page, setPage] = useState(1);

  const filtered = useMemo(
    () =>
      orders.filter((o) => {
        if (!filter) return true;
        const q = filter.toLowerCase();
        return (
          o.id.toLowerCase().includes(q) ||
          (statusLabels[o.status] || "").includes(q) ||
          o.items.some((i) => i.product.name.toLowerCase().includes(q))
        );
      }),
    [orders, filter],
  );

  const [prevFilter, setPrevFilter] = useState(filter);
  if (filter !== prevFilter) {
    setPrevFilter(filter);
    setPage(1);
  }
  const totalPages = Math.max(1, Math.ceil(filtered.length / DEFAULT_PAGE_SIZE));
  const currentPage = Math.min(Math.max(1, page), totalPages);
  const paged = filtered.slice((currentPage - 1) * DEFAULT_PAGE_SIZE, currentPage * DEFAULT_PAGE_SIZE);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">注文履歴</h1>

      <Input
        placeholder="注文ID、商品名、ステータスで検索..."
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
      />

      {filtered.length === 0 ? (
        <Card>
          <CardContent className="pt-6 text-center text-muted-foreground">
            {filter ? "検索結果がありません" : "注文はまだありません"}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {paged.map((order) => (
            <Card key={order.id}>
              <CardContent className="pt-4 pb-4">
                <div
                  className="flex items-center justify-between cursor-pointer"
                  onClick={() => setExpandedId(expandedId === order.id ? null : order.id)}
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-medium text-sm truncate">注文 #{order.id.slice(0, 8)}</p>
                      <span
                        className={`text-xs px-2 py-0.5 rounded-full ${statusColors[order.status] || ""}`}
                      >
                        {statusLabels[order.status] || order.status}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {new Date(order.createdAt).toLocaleDateString("ja-JP")}{" "}
                      {new Date(order.createdAt).toLocaleTimeString("ja-JP", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                      {" · "}
                      {order.items.length}点
                    </p>
                  </div>
                  <span className="text-sm font-semibold ml-2">
                    {formatPrice(order.totalAmount)}
                  </span>
                </div>

                {expandedId === order.id && (
                  <div className="mt-3 pt-3 border-t space-y-2">
                    {order.items.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between text-sm"
                      >
                        <Link
                          href={`/shop/${item.product.id}`}
                          className="truncate hover:underline"
                        >
                          {item.product.name}
                        </Link>
                        <span className="text-muted-foreground whitespace-nowrap ml-2">
                          {formatPrice(item.price)} × {item.quantity}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Pagination currentPage={currentPage} totalPages={totalPages} onPageChange={setPage} />
    </div>
  );
}
