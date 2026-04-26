"use client";

import { useMemo } from "react";
import { useLocaleContext } from "./context";
import { translations, type Translations } from "./locales";

type PathKeys<T, Prefix extends string = ""> = T extends object
  ? {
      [K in keyof T]: K extends string
        ? T[K] extends object
          ? PathKeys<T[K], `${Prefix}${K}.`>
          : `${Prefix}${K}`
        : never;
    }[keyof T]
  : never;

export type TranslationKey = PathKeys<Translations>;

function getNestedValue(obj: Translations, path: string): string {
  const keys = path.split(".");
  let value: unknown = obj;

  for (const key of keys) {
    if (value && typeof value === "object" && key in value) {
      value = (value as Record<string, unknown>)[key];
    } else {
      return path;
    }
  }

  return typeof value === "string" ? value : path;
}

export function useTranslations() {
  const { locale } = useLocaleContext();

  const t = useMemo(() => {
    const localeTranslations = translations[locale] as Translations;

    return (key: TranslationKey): string => {
      return getNestedValue(localeTranslations, key);
    };
  }, [locale]);

  return { t };
}
