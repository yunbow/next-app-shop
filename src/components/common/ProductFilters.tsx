"use client";

import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Search } from "lucide-react";
import { useTranslations } from "@/lib/i18n/use-translations";

interface ProductFiltersProps {
  search: string;
  onSearchChange: (value: string) => void;
  category?: string;
  onCategoryChange: (value: string) => void;
  sortBy: string;
  onSortChange: (value: string) => void;
  categories?: Array<{ id: string; name: string }>;
}

export function ProductFilters({
  search,
  onSearchChange,
  category,
  onCategoryChange,
  sortBy,
  onSortChange,
  categories = [],
}: ProductFiltersProps) {
  const { t } = useTranslations();

  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
      <div className="relative flex-1">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          placeholder={t("common.search")}
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          className="pl-9"
        />
      </div>

      {categories.length > 0 && (
        <Select value={category || "all"} onValueChange={onCategoryChange}>
          <SelectTrigger className="w-full sm:w-[180px]">
            <SelectValue placeholder={t("common.allCategories")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("common.allCategories")}</SelectItem>
            {categories.map((cat) => (
              <SelectItem key={cat.id} value={cat.id}>
                {cat.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}

      <Select value={sortBy} onValueChange={onSortChange}>
        <SelectTrigger className="w-full sm:w-[180px]">
          <SelectValue placeholder={t("common.sortBy")} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="latest">{t("common.latest")}</SelectItem>
          <SelectItem value="price_low">{t("product.priceLowToHigh")}</SelectItem>
          <SelectItem value="price_high">{t("product.priceHighToLow")}</SelectItem>
          <SelectItem value="popular">{t("common.popular")}</SelectItem>
        </SelectContent>
      </Select>
    </div>
  );
}
