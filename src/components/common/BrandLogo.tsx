"use client";

import Link from "next/link";
import Image from "next/image";
import { useTranslations } from "@/lib/i18n";
import { cn } from "@/lib/utils";

type BrandLogoProps = {
  href?: string;
  compact?: boolean;
  className?: string;
};

export function BrandLogo({ href = "/", compact = false, className }: BrandLogoProps) {
  const { t } = useTranslations();
  const label = t("common.appName");

  return (
    <Link
      href={href}
      className={cn("inline-flex items-center gap-2 font-bold", className)}
      aria-label={label}
    >
      <Image
        src="/brand/shop-icon.png"
        alt=""
        width={32}
        height={32}
        className="h-8 w-8 rounded-md object-cover"
        aria-hidden={true}
      />
      {!compact && <span>{label}</span>}
    </Link>
  );
}
