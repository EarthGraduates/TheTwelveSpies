export const LOCALES = ["en", "zh-CN"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "en";

export function normalizeLocale(value?: string | null): Locale {
  if (value === "zh-CN" || value === "zh" || value === "cn") return "zh-CN";
  return "en";
}

export function isZh(locale?: string | null): boolean {
  return normalizeLocale(locale) === "zh-CN";
}
