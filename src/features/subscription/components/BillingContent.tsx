"use client";

import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { BackLink } from "@/components/common/BackLink";
import { Check, X, CreditCard, ExternalLink, Zap } from "lucide-react";
import { toast } from "sonner";
import { PLANS, isPlanHigher, WISHLIST_LIMIT, SUBSCRIPTION_POINT_MULTIPLIER } from "../config/plans";
import type { SubscriptionData, SubscriptionPlan } from "../types";
import { format } from "date-fns";
import { ja } from "date-fns/locale";

interface BillingContentProps {
  subscription: SubscriptionData;
  stripePriceIdBasic: string | undefined;
  stripePriceIdPremium: string | undefined;
  stripeEnabled: boolean;
}

// 比較表に表示する機能一覧
const FEATURE_MATRIX = [
  {
    label: "ポイント付与倍率",
    free: "1倍",
    basic: "2倍",
    premium: "3倍",
    highlight: true,
  },
  {
    label: "ウィッシュリスト上限",
    free: "10件",
    basic: "30件",
    premium: "無制限",
    highlight: true,
  },
  {
    label: "価格下落通知",
    free: false,
    basic: false,
    premium: true,
    highlight: false,
  },
  {
    label: "在庫復活通知",
    free: false,
    basic: false,
    premium: true,
    highlight: false,
  },
  {
    label: "商品の閲覧・購入",
    free: true,
    basic: true,
    premium: true,
    highlight: false,
  },
  {
    label: "注文履歴・レビュー",
    free: true,
    basic: true,
    premium: true,
    highlight: false,
  },
] as const;

export function BillingContent({
  subscription,
  stripePriceIdBasic,
  stripePriceIdPremium,
  stripeEnabled,
}: BillingContentProps) {
  const [loadingPlan, setLoadingPlan] = useState<SubscriptionPlan | null>(null);
  const [portalLoading, setPortalLoading] = useState(false);

  const currentPlan = subscription.plan as SubscriptionPlan;

  function getPriceId(plan: SubscriptionPlan): string | undefined {
    if (plan === "basic") return stripePriceIdBasic;
    if (plan === "premium") return stripePriceIdPremium;
    return undefined;
  }

  async function handleSubscribe(plan: SubscriptionPlan) {
    const priceId = getPriceId(plan);
    if (!priceId) {
      toast.error("このプランは現在利用できません");
      return;
    }
    setLoadingPlan(plan);
    try {
      const res = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ priceId }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "エラーが発生しました");
        return;
      }
      window.location.href = data.url;
    } catch {
      toast.error("決済ページへの移動に失敗しました");
    } finally {
      setLoadingPlan(null);
    }
  }

  async function handlePortal() {
    setPortalLoading(true);
    try {
      const res = await fetch("/api/stripe/portal", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "エラーが発生しました");
        return;
      }
      window.location.href = data.url;
    } catch {
      toast.error("管理ポータルへの移動に失敗しました");
    } finally {
      setPortalLoading(false);
    }
  }

  function getButtonLabel(plan: SubscriptionPlan): string {
    if (plan === currentPlan) return "現在のプラン";
    if (plan === "free") return "ダウングレード";
    if (isPlanHigher(plan, currentPlan)) return "アップグレード";
    return "ダウングレード";
  }

  function getButtonVariant(plan: SubscriptionPlan): "default" | "outline" | "secondary" {
    if (plan === currentPlan) return "secondary";
    if (isPlanHigher(plan, currentPlan)) return "default";
    return "outline";
  }

  function renderCellValue(val: string | boolean) {
    if (val === true) return <Check className="h-4 w-4 text-primary mx-auto" />;
    if (val === false) return <X className="h-4 w-4 text-muted-foreground mx-auto" />;
    return <span className="font-medium text-sm">{val}</span>;
  }

  return (
    <div className="pb-8 space-y-8">
      <div>
        <BackLink href="/settings" label="設定に戻る" />
        <h1 className="text-2xl font-bold mb-1">サブスクリプション</h1>
        <p className="text-muted-foreground">プランを管理し、ご利用状況を確認できます。</p>
      </div>

      {/* 現在のサブスクリプション情報 */}
      {subscription.currentPeriodEnd && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <CreditCard className="h-4 w-4" />
              現在のサブスクリプション
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">プラン</span>
              <span className="font-semibold capitalize">{currentPlan}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">ステータス</span>
              <StatusBadge status={subscription.status} />
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">
                {subscription.cancelAtPeriodEnd ? "終了日" : "次回更新日"}
              </span>
              <span>
                {format(new Date(subscription.currentPeriodEnd), "yyyy年M月d日", { locale: ja })}
              </span>
            </div>
            {stripeEnabled && subscription.stripeCustomerId && (
              <div className="pt-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handlePortal}
                  disabled={portalLoading}
                  className="w-full"
                >
                  <ExternalLink className="h-4 w-4 mr-2" />
                  {portalLoading ? "移動中..." : "請求ポータルで管理する"}
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* プラン比較表 */}
      <div>
        <h2 className="text-lg font-semibold mb-3">プラン比較</h2>
        <div className="rounded-lg border overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-muted/50">
                <th className="text-left p-3 font-medium w-1/2">機能</th>
                {PLANS.map((p) => (
                  <th key={p.id} className="text-center p-3 font-medium">
                    <div className="flex flex-col items-center gap-1">
                      <span>{p.name}</span>
                      {p.id === currentPlan && (
                        <Badge variant="default" className="text-[10px] px-1.5 py-0">現在</Badge>
                      )}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {FEATURE_MATRIX.map((row, i) => (
                <tr
                  key={row.label}
                  className={[
                    i % 2 === 0 ? "bg-background" : "bg-muted/20",
                    row.highlight ? "font-medium" : "",
                  ].join(" ")}
                >
                  <td className="p-3 text-left">
                    {row.highlight && <Zap className="h-3.5 w-3.5 text-amber-500 inline mr-1.5 -mt-0.5" />}
                    {row.label}
                  </td>
                  <td className="p-3 text-center">{renderCellValue(row.free as string | boolean)}</td>
                  <td className="p-3 text-center">{renderCellValue(row.basic as string | boolean)}</td>
                  <td className="p-3 text-center">{renderCellValue(row.premium as string | boolean)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* プランカード */}
      <div>
        <h2 className="text-lg font-semibold mb-3">プランを選択</h2>
        <div className="grid gap-4 md:grid-cols-3">
          {PLANS.map((plan) => {
            const isCurrentPlan = plan.id === currentPlan;
            const isLoading = loadingPlan === plan.id;

            return (
              <Card
                key={plan.id}
                className={isCurrentPlan ? "border-primary ring-1 ring-primary" : undefined}
              >
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-lg">{plan.name}</CardTitle>
                    {isCurrentPlan && (
                      <Badge variant="default" className="text-xs">現在のプラン</Badge>
                    )}
                  </div>
                  <div className="text-2xl font-bold">{plan.priceLabel}</div>
                  <CardDescription>{plan.description}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <ul className="space-y-2">
                    {plan.features.map((feature) => (
                      <li key={feature} className="flex items-start gap-2 text-sm">
                        <Check className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                  <Button
                    className="w-full"
                    variant={getButtonVariant(plan.id)}
                    disabled={
                      isCurrentPlan ||
                      isLoading ||
                      (!stripeEnabled && plan.id !== "free")
                    }
                    onClick={() => {
                      if (!isCurrentPlan && plan.id !== "free") handleSubscribe(plan.id);
                    }}
                  >
                    {isLoading ? "移動中..." : getButtonLabel(plan.id)}
                  </Button>
                  {!stripeEnabled && plan.id !== "free" && (
                    <p className="text-xs text-muted-foreground text-center">
                      現在このプランは利用できません
                    </p>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
    active:     { label: "有効",          variant: "default" },
    trialing:   { label: "トライアル中",   variant: "secondary" },
    canceled:   { label: "キャンセル済",   variant: "outline" },
    past_due:   { label: "支払い遅延",     variant: "destructive" },
    incomplete: { label: "未完了",         variant: "destructive" },
  };
  const config = map[status] ?? { label: status, variant: "outline" as const };
  return <Badge variant={config.variant}>{config.label}</Badge>;
}
