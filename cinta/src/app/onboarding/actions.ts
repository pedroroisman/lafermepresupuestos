"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getUser, BUSINESS_COOKIE } from "@/lib/session";
import { isLocale, LOCALE_COOKIE } from "@/lib/i18n";
import { isCurrency, parseTax } from "@/lib/options";

export type OnboardingState = { error?: "name" | "save" };

export async function createBusiness(_prev: OnboardingState, formData: FormData): Promise<OnboardingState> {
  if (!(await getUser())) redirect("/login");

  const name = String(formData.get("name") ?? "").trim();
  const locale = String(formData.get("locale"));
  const currency = String(formData.get("currency"));
  const units = String(formData.get("units"));
  const tax = parseTax(formData.get("tax_rate"));
  if (!name || name.length > 120) return { error: "name" };
  if (!isLocale(locale) || !isCurrency(currency) || !["metric", "imperial"].includes(units) || tax === null) {
    return { error: "save" };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_business", {
    p_name: name,
    p_locale: locale,
    p_currency: currency,
    p_units: units,
    p_tax_rate: tax,
    p_tax_included: formData.get("tax_included") === "on",
  });
  if (error || !data) return { error: "save" };

  const jar = await cookies();
  const year = 60 * 60 * 24 * 365;
  jar.set(BUSINESS_COOKIE, String(data), { path: "/", maxAge: year, sameSite: "lax", httpOnly: true });
  jar.set(LOCALE_COOKIE, locale, { path: "/", maxAge: year, sameSite: "lax" });
  redirect("/hoy");
}
