import type { PlanConfig, SubscriptionPlan } from "../types";

export const PLAN_ORDER: SubscriptionPlan[] = ["free", "basic", "premium"];

/** サブスクリプションプランごとのポイント倍率（tier倍率と比較してmaxを使用） */
export const SUBSCRIPTION_POINT_MULTIPLIER: Record<SubscriptionPlan, number> = {
  free: 1.0,
  basic: 2.0,
  premium: 3.0,
};

/** サブスクリプションプランごとのウィッシュリスト上限件数 */
export const WISHLIST_LIMIT: Record<SubscriptionPlan, number> = {
  free: 10,
  basic: 30,
  premium: Number.MAX_SAFE_INTEGER,
};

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
