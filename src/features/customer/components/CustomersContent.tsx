"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { formatPrice } from "@/lib/utils";
import { Pagination, DEFAULT_PAGE_SIZE } from "@/components/common/Pagination";

type Customer = {
  id: string;
  name: string | null;
  email: string;
  image: string | null;
  createdAt: Date;
  orderCount: number;
  reviewCount: number;
  totalSpent: number;
};

export function CustomersContent({ customers }: { customers: Customer[] }) {
  const [filter, setFilter] = useState("");
  const [page, setPage] = useState(1);

  const filtered = useMemo(
    () =>
      customers.filter((c) => {
        if (!filter) return true;
        const q = filter.toLowerCase();
        return (
          c.name?.toLowerCase().includes(q) ||
          c.email.toLowerCase().includes(q)
        );
      }),
    [customers, filter],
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
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">顧客管理</h1>
        <p className="text-sm text-muted-foreground">{customers.length}人</p>
      </div>

      <Input
        placeholder="名前、メールアドレスで検索..."
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
      />

      {filtered.length === 0 ? (
        <Card>
          <CardContent className="pt-6 text-center text-muted-foreground">
            {filter ? "検索結果がありません" : "顧客がまだいません"}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {paged.map((c) => (
            <Link key={c.id} href={`/users/${c.id}`} className="block">
              <Card className="hover:bg-accent transition-colors cursor-pointer">
                <CardContent className="pt-3 pb-3">
                  <div className="flex items-center gap-3">
                    <Avatar className="h-10 w-10">
                      <AvatarImage src={c.image || undefined} />
                      <AvatarFallback>
                        {c.name?.[0]?.toUpperCase() || c.email[0].toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm truncate">
                        {c.name || "名前未設定"}
                      </p>
                      <p className="text-xs text-muted-foreground truncate">
                        {c.email}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-medium">
                        {formatPrice(c.totalSpent)}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        注文{c.orderCount}件 · レビュー{c.reviewCount}件
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}

      <Pagination currentPage={currentPage} totalPages={totalPages} onPageChange={setPage} />
    </div>
  );
}
