"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import { ChevronLeft, ChevronRight, ClipboardList, LayoutDashboard, LogOut } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { BrandLogo } from "@/components/common/BrandLogo";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import type { SubscriptionPlan } from "@/lib/subscription-plans";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  PackageIcon,
  ShoppingCartIcon,
  UsersIcon,
  UserIcon,
  SettingsIcon,
} from "./icons";
import { Store, ShoppingBag } from "lucide-react";
import { useTranslations } from "@/lib/i18n";

type NavItem = {
  labelKey: "home" | "shop" | "cart" | "orderHistory" | "products" | "orders" | "customers" | "profile" | "settings";
  href: string;
  icon: React.ReactNode;
  authRequired?: boolean;
  adminOnly?: boolean;
};

const getNavItems = (userId?: string): NavItem[] => [
  { labelKey: "home", href: "/dashboard", icon: <LayoutDashboard className="h-5 w-5" /> },
  { labelKey: "shop", href: "/shop", icon: <Store className="h-5 w-5" />, authRequired: true },
  { labelKey: "cart", href: "/cart", icon: <ShoppingBag className="h-5 w-5" />, authRequired: true },
  { labelKey: "orderHistory", href: "/order-history", icon: <ClipboardList className="h-5 w-5" />, authRequired: true },
  { labelKey: "products", href: "/products", icon: <PackageIcon />, authRequired: true, adminOnly: true },
  { labelKey: "orders", href: "/orders", icon: <ShoppingCartIcon />, authRequired: true, adminOnly: true },
  { labelKey: "customers", href: "/customers", icon: <UsersIcon />, authRequired: true, adminOnly: true },
  { labelKey: "profile", href: userId ? `/users/${userId}` : "/dashboard", icon: <UserIcon />, authRequired: true },
  { labelKey: "settings", href: "/settings", icon: <SettingsIcon />, authRequired: true },
];

const PLAN_LABEL: Record<SubscriptionPlan, string> = {
  free: "Free",
  basic: "Basic",
  premium: "Premium",
};

const PLAN_BADGE_CLASS: Record<SubscriptionPlan, string> = {
  free: "bg-muted text-muted-foreground",
  basic: "bg-sky-500 text-white",
  premium: "bg-amber-500 text-white",
};

export function Sidebar() {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [showLogoutDialog, setShowLogoutDialog] = useState(false);
  const [plan, setPlan] = useState<SubscriptionPlan | null>(null);
  const pathname = usePathname();
  const { data: session, status } = useSession();
  const { t } = useTranslations();

  const [prevStatus, setPrevStatus] = useState(status);
  if (status !== prevStatus) {
    setPrevStatus(status);
    if (status !== "authenticated") setPlan(null);
  }

  useEffect(() => {
    if (status !== "authenticated") return;
    let cancelled = false;
    fetch("/api/subscription")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { plan?: SubscriptionPlan } | null) => {
        if (!cancelled && data?.plan) setPlan(data.plan);
      })
      .catch(() => {
        /* ignore — badge simply won't render */
      });
    return () => {
      cancelled = true;
    };
  }, [status]);

  const filteredNavItems = getNavItems(session?.user?.id).filter((item) => {
    if (item.authRequired && !session) {
      return false;
    }
    if (item.adminOnly && !session?.user?.isAdmin) {
      return false;
    }
    return true;
  });

  const handleLogout = async () => {
    await signOut({ callbackUrl: "/" });
    setShowLogoutDialog(false);
  };

  const getUserInitial = () => {
    if (session?.user?.name) {
      return session.user.name.charAt(0).toUpperCase();
    }
    if (session?.user?.email) {
      return session.user.email.charAt(0).toUpperCase();
    }
    return "U";
  };

  return (
    <>
      <aside
        className={cn(
          "hidden md:flex flex-col border-r bg-background transition-all duration-300",
          isCollapsed ? "w-16" : "w-64"
        )}
        aria-label="Sidebar navigation"
      >
        {/* Header */}
        <div
          className={cn(
            "flex items-center border-b",
            isCollapsed ? "flex-col gap-2 p-2" : "justify-between p-4",
          )}
        >
          <BrandLogo
            href="/dashboard"
            compact={isCollapsed}
            className={cn("text-lg", isCollapsed && "justify-center")}
          />
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setIsCollapsed(!isCollapsed)}
            aria-label={isCollapsed ? t("sidebar.expand") : t("sidebar.collapse")}
            className={cn(isCollapsed && "h-7 w-7")}
          >
            {isCollapsed ? (
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            )}
          </Button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 p-2 space-y-1" aria-label="Main navigation">
          {filteredNavItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-3 px-3 py-2 rounded-md transition-colors",
                pathname === item.href
                  ? "bg-accent text-accent-foreground"
                  : "hover:bg-accent hover:text-accent-foreground",
                isCollapsed && "justify-center"
              )}
              aria-label={t(`nav.${item.labelKey}`)}
              aria-current={pathname === item.href ? "page" : undefined}
            >
              <span aria-hidden="true">{item.icon}</span>
              {!isCollapsed && <span>{t(`nav.${item.labelKey}`)}</span>}
            </Link>
          ))}
        </nav>

        {/* User Info */}
        {session && (
          <div className="p-4 border-t">
            <button
              onClick={() => setShowLogoutDialog(true)}
              className={cn(
                "flex items-center gap-3 w-full p-2 rounded-md hover:bg-accent transition-colors",
                isCollapsed && "justify-center"
              )}
              aria-label={t("accessibility.userMenu")}
            >
              <Avatar className="h-8 w-8">
                <AvatarFallback>{getUserInitial()}</AvatarFallback>
              </Avatar>
              {!isCollapsed && (
                <div className="flex-1 text-left overflow-hidden">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-medium truncate">
                      {session.user?.name || t("common.nameNotSet")}
                    </p>
                    {plan && (
                      <Badge className={cn("shrink-0", PLAN_BADGE_CLASS[plan])}>
                        {PLAN_LABEL[plan]}
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground truncate">
                    {session.user?.email}
                  </p>
                </div>
              )}
            </button>
          </div>
        )}
      </aside>

      {/* Logout Dialog */}
      <Dialog open={showLogoutDialog} onOpenChange={setShowLogoutDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("sidebar.logoutConfirm")}</DialogTitle>
            <DialogDescription>{t("sidebar.logoutDescription")}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowLogoutDialog(false)}>
              {t("common.cancel")}
            </Button>
            <Button onClick={handleLogout} className="gap-2">
              <LogOut className="h-4 w-4" aria-hidden="true" />
              {t("sidebar.logout")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
