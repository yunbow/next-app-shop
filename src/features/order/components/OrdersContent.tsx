"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { updateOrderStatus } from "@/features/product/server/order-actions";
import { formatPrice } from "@/lib/utils";
import { toast } from "sonner";
import { Pagination, DEFAULT_PAGE_SIZE } from "@/components/common/Pagination";

type Order = {
  id: string;
  status: string;
  totalAmount: number;
  createdAt: Date;
  user: { id: string; name: string | null; email: string };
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

const nextStatus: Record<string, string> = {
  pending: "processing",
  processing: "shipped",
  shipped: "delivered",
};

const nextStatusLabel: Record<string, string> = {
  pending: "処理開始",
  processing: "発送",
  shipped: "配達完了",
};

export function OrdersContent({ orders }: { orders: Order[] }) {
  const router = useRouter();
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
          o.user.name?.toLowerCase().includes(q) ||
          o.user.email.toLowerCase().includes(q) ||
          (statusLabels[o.status] || "").includes(q)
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

  const handleStatusUpdate = async (orderId: string, status: string) => {
    const result = await updateOrderStatus({
      id: orderId,
      status: status as "pending" | "processing" | "shipped" | "delivered" | "cancelled",
    });
    if (result.success) {
      toast.success("注文ステータスを更新しました");
      router.refresh();
    } else {
      toast.error(result.error);
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">注文管理</h1>

      <Input
        placeholder="注文ID、顧客名、ステータスで検索..."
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
                      <p className="font-medium text-sm">
                        {order.user.name || order.user.email}
                      </p>
                      <span className={`text-xs px-2 py-0.5 rounded-full ${statusColors[order.status] || ""}`}>
                        {statusLabels[order.status] || order.status}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {new Date(order.createdAt).toLocaleDateString("ja-JP")}{" "}
                      {new Date(order.createdAt).toLocaleTimeString("ja-JP", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                      {" · "}{order.items.length}点
                    </p>
                  </div>
                  <span className="text-sm font-semibold ml-2">
                    {formatPrice(order.totalAmount)}
                  </span>
                </div>

                {/* Expanded Details */}
                {expandedId === order.id && (
                  <div className="mt-3 pt-3 border-t space-y-2">
                    {order.items.map((item) => (
                      <div key={item.id} className="flex items-center justify-between text-sm">
                        <span className="truncate">{item.product.name}</span>
                        <span className="text-muted-foreground whitespace-nowrap ml-2">
                          {formatPrice(item.price)} × {item.quantity}
                        </span>
                      </div>
                    ))}
                    <div className="flex gap-2 pt-2">
                      {nextStatus[order.status] && (
                        <Button
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleStatusUpdate(order.id, nextStatus[order.status]);
                          }}
                        >
                          {nextStatusLabel[order.status]}
                        </Button>
                      )}
                      {order.status !== "cancelled" && order.status !== "delivered" && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="text-destructive hover:text-destructive"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleStatusUpdate(order.id, "cancelled");
                          }}
                        >
                          キャンセル
                        </Button>
                      )}
                    </div>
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
