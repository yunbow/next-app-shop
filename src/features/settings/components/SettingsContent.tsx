"use client";

import Link from "next/link";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Globe, Key, Clock, Shield, CreditCard } from "lucide-react";
import { useTranslations } from "@/lib/i18n";
import type { SubscriptionPlan } from "@/features/subscription/types";

const PLAN_LABEL: Record<SubscriptionPlan, string> = {
  free: "Free",
  basic: "Basic",
  premium: "Premium",
};

const PLAN_BADGE_VARIANT: Record<SubscriptionPlan, "outline" | "secondary" | "default"> = {
  free: "outline",
  basic: "secondary",
  premium: "default",
};

interface SettingsContentProps {
  currentPlan: SubscriptionPlan;
}

export function SettingsContent({ currentPlan }: SettingsContentProps) {
  const { t } = useTranslations();

  return (
    <div className="container max-w-2xl py-6 space-y-6">
      <h1 className="text-2xl font-bold">{t("settings.title")}</h1>

      <div className="space-y-4">
        {/* Subscription Settings Link */}
        <Link href="/settings/billing" className="block">
          <Card className="hover:bg-accent transition-colors cursor-pointer">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <CreditCard className="h-5 w-5" />
                サブスクリプション
                <Badge variant={PLAN_BADGE_VARIANT[currentPlan]} className="ml-1 text-xs">
                  {PLAN_LABEL[currentPlan]}
                </Badge>
              </CardTitle>
              <CardDescription>現在のプランの確認・変更</CardDescription>
            </CardHeader>
          </Card>
        </Link>

        {/* Appearance Settings Link */}
        <Link href="/settings/appearance" className="block">
          <Card className="hover:bg-accent transition-colors cursor-pointer">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Globe className="h-5 w-5" />
                {t("settings.appearance")}
              </CardTitle>
              <CardDescription>{t("settings.appearanceDescription")}</CardDescription>
            </CardHeader>
          </Card>
        </Link>

        {/* Account Settings Link */}
        <Link href="/settings/account" className="block">
          <Card className="hover:bg-accent transition-colors cursor-pointer">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Shield className="h-5 w-5" />
                {t("settings.account")}
              </CardTitle>
              <CardDescription>{t("settings.accountDescription")}</CardDescription>
            </CardHeader>
          </Card>
        </Link>

        {/* Password Change Link */}
        <Link href="/settings/password" className="block">
          <Card className="hover:bg-accent transition-colors cursor-pointer">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Key className="h-5 w-5" />
                パスワード変更
              </CardTitle>
              <CardDescription>パスワードを変更します</CardDescription>
            </CardHeader>
          </Card>
        </Link>

        {/* Login History Link */}
        <Link href="/settings/login-history" className="block">
          <Card className="hover:bg-accent transition-colors cursor-pointer">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Clock className="h-5 w-5" />
                ログイン履歴
              </CardTitle>
              <CardDescription>ログイン履歴を確認します</CardDescription>
            </CardHeader>
          </Card>
        </Link>
      </div>
    </div>
  );
}
