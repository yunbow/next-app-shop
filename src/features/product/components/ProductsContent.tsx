"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { createProduct, deleteProduct } from "@/features/product/server/product-actions";
import { formatPrice } from "@/lib/utils";
import { toast } from "sonner";
import { Pagination, DEFAULT_PAGE_SIZE } from "@/components/common/Pagination";

type Product = {
  id: string;
  name: string;
  description: string;
  price: number;
  stock: number;
  imageUrl: string | null;
  createdAt: Date;
  _count: { reviews: number; orderItems: number };
};

export function ProductsContent({ products }: { products: Product[] }) {
  const router = useRouter();
  const [filter, setFilter] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [page, setPage] = useState(1);

  // Create form state
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [stock, setStock] = useState("");

  const filtered = useMemo(
    () =>
      products.filter((p) => {
        if (!filter) return true;
        const q = filter.toLowerCase();
        return p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q);
      }),
    [products, filter],
  );

  const [prevFilter, setPrevFilter] = useState(filter);
  if (filter !== prevFilter) {
    setPrevFilter(filter);
    setPage(1);
  }
  const totalPages = Math.max(1, Math.ceil(filtered.length / DEFAULT_PAGE_SIZE));
  const currentPage = Math.min(Math.max(1, page), totalPages);
  const paged = filtered.slice((currentPage - 1) * DEFAULT_PAGE_SIZE, currentPage * DEFAULT_PAGE_SIZE);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    const result = await createProduct({
      name,
      description,
      price: Number(price),
      stock: Number(stock),
    });
    setIsLoading(false);

    if (result.success) {
      toast.success("商品を作成しました");
      setShowCreate(false);
      setName("");
      setDescription("");
      setPrice("");
      setStock("");
      router.refresh();
    } else {
      toast.error(result.error);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setIsLoading(true);
    const result = await deleteProduct(deleteTarget);
    setIsLoading(false);
    setDeleteTarget(null);
    if (result.success) {
      toast.success("商品を削除しました");
      router.refresh();
    } else {
      toast.error(result.error);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">商品管理</h1>
        <Button onClick={() => setShowCreate(true)}>商品を追加</Button>
      </div>

      <Input
        placeholder="商品名で検索..."
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
      />

      {filtered.length === 0 ? (
        <Card>
          <CardContent className="pt-6 text-center text-muted-foreground">
            {filter ? "検索結果がありません" : "商品がまだありません。「商品を追加」から登録しましょう。"}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {paged.map((p) => (
            <Card key={p.id}>
              <CardContent className="pt-4 pb-4">
                <div className="flex items-start justify-between">
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold truncate">{p.name}</p>
                    <p className="text-sm text-muted-foreground line-clamp-1 mt-0.5">
                      {p.description}
                    </p>
                    <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
                      <span className="font-medium text-foreground text-sm">
                        {formatPrice(p.price)}
                      </span>
                      <span className={p.stock === 0 ? "text-red-600" : p.stock <= 5 ? "text-yellow-600" : ""}>
                        在庫: {p.stock}
                      </span>
                      <span>注文: {p._count.orderItems}</span>
                      <span>レビュー: {p._count.reviews}</span>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-destructive hover:text-destructive h-7 px-2 ml-2"
                    onClick={() => setDeleteTarget(p.id)}
                  >
                    削除
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Pagination currentPage={currentPage} totalPages={totalPages} onPageChange={setPage} />

      {/* Create Dialog */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>商品を追加</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="product-name">商品名 *</Label>
              <Input
                id="product-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="例: Tシャツ（ブラック）"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="product-desc">説明 *</Label>
              <Input
                id="product-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="商品の説明"
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="product-price">価格（円）*</Label>
                <Input
                  id="product-price"
                  type="number"
                  min="1"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="1000"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="product-stock">在庫数 *</Label>
                <Input
                  id="product-stock"
                  type="number"
                  min="0"
                  value={stock}
                  onChange={(e) => setStock(e.target.value)}
                  placeholder="10"
                  required
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowCreate(false)}>
                キャンセル
              </Button>
              <Button type="submit" disabled={isLoading || !name || !description || !price || !stock}>
                {isLoading ? "作成中..." : "作成"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Dialog */}
      <Dialog open={!!deleteTarget} onOpenChange={() => setDeleteTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>商品を削除</DialogTitle>
            <DialogDescription>
              この商品を削除しますか？この操作は取り消せません。
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>
              キャンセル
            </Button>
            <Button variant="destructive" onClick={handleDelete} disabled={isLoading}>
              {isLoading ? "削除中..." : "削除"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
