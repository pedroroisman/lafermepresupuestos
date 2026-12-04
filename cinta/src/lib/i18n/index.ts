import "server-only";
import { cookies, headers } from "next/headers";
import es, { type Dict } from "./es";
import en from "./en";

export const LOCALES = ["es", "en"] as const;
export type Locale = (typeof LOCALES)[number];
export const LOCALE_COOKIE = "cinta_locale";

const dicts: Record<Locale, Dict> = { es, en };

export function isLocale(v: unknown): v is Locale {
  return typeof v === "string" && (LOCALES as readonly string[]).includes(v);
}

/** Idioma de la herramienta: el elegido (cookie) o el del navegador; castellano por defecto. */
export async function getLocale(): Promise<Locale> {
  const fromCookie = (await cookies()).get(LOCALE_COOKIE)?.value;
  if (isLocale(fromCookie)) return fromCookie;
  const accept = (await headers()).get("accept-language") ?? "";
  const first = accept.split(",")[0]?.trim().slice(0, 2).toLowerCase();
  return isLocale(first) ? first : "es";
}

export async function getDict(): Promise<Dict> {
  return dicts[await getLocale()];
}

export function fill(text: string, vars: Record<string, string>) {
  return text.replace(/\{(\w+)\}/g, (_, k: string) => vars[k] ?? "");
}

export type { Dict };
