import type { PlanConfig } from "../types";
import {
  type SubscriptionPlan,
  SUBSCRIPTION_POINT_MULTIPLIER,
  WISHLIST_LIMIT,
} from "@/lib/subscription-plans";

export { SUBSCRIPTION_POINT_MULTIPLIER, WISHLIST_LIMIT };

export const PLAN_ORDER: SubscriptionPlan[] = ["free", "basic", "premium"];

export const PLANS: PlanConfig[] = [
  {
    id: "free",
    name: "Free",
    price: 0,
    priceLabel: "無料",
    description: "基本的なショッピング機能",
    features: [
      "商品の閲覧・購入・レビュー",
      "注文履歴の確認",
      "ポイント付与 (1倍)",
      "ウィッシュリスト 10件まで",
    ],
  },
  {
    id: "basic",
    name: "Basic",
    price: 980,
    priceLabel: "¥980 / 月",
    description: "ポイントとウィッシュリストを強化",
    features: [
      "Freeの全機能",
      "ポイント付与 2倍",
      "ウィッシュリスト 30件まで",
      "優先カスタマーサポート",
    ],
  },
  {
    id: "premium",
    name: "Premium",
    price: 2980,
    priceLabel: "¥2,980 / 月",
    description: "最大限の特典と優先対応",
    features: [
      "Basicの全機能",
      "ポイント付与 3倍",
      "ウィッシュリスト 無制限",
      "価格下落・在庫復活をリアルタイム通知",
    ],
  },
];

export function getPlanConfig(plan: SubscriptionPlan): PlanConfig {
  return PLANS.find((p) => p.id === plan) ?? PLANS[0];
}

export function isPlanHigher(a: SubscriptionPlan, b: SubscriptionPlan): boolean {
  return PLAN_ORDER.indexOf(a) > PLAN_ORDER.indexOf(b);
}
