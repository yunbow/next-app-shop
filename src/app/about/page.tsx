"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-2xl p-4 space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl">このサービスについて</CardTitle>
        </CardHeader>
        <CardContent className="prose dark:prose-invert max-w-none">
          <section>
            <h2 className="text-xl font-semibold mb-3">サービス概要</h2>
            <p>Shopは、商品の出品・購入・管理ができるECプラットフォームです。簡単に商品を登録し、オンラインで販売・購入することができます。</p>
          </section>

          <section className="mt-6">
            <h2 className="text-xl font-semibold mb-3">主な機能</h2>
            <ul className="list-disc pl-6 space-y-2">
              <li>商品の出品と管理</li>
              <li>カテゴリ・タグによる商品検索</li>
              <li>カート・注文管理</li>
              <li>レビュー・評価機能</li>
              <li>ダークモード・多言語対応</li>
            </ul>
          </section>

          <section className="mt-6">
            <h2 className="text-xl font-semibold mb-3">技術スタック</h2>
            <p>Next.js / TypeScript / Prisma / Tailwind CSS</p>
          </section>
        </CardContent>
      </Card>
    </div>
  );
}
