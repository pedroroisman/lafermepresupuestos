import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type Role = "owner" | "manager" | "seller";
export const BUSINESS_COOKIE = "cinta_business";

export type Business = {
  id: string;
  name: string;
  locale: "es" | "en";
  currency: string;
  units: "metric" | "imperial";
  tax_rate: number;
  tax_included: boolean;
  brand_color: string;
  logo_url: string | null;
  hide_margins_from_sellers: boolean;
  plan: string;
  trial_ends_at: string;
};

export type Context = {
  userId: string;
  email: string | null;
  role: Role;
  business: Business;
  businesses: { id: string; name: string }[];
};

/** Usuario validado (el token se verifica, no se confía en la cookie). */
export const getUser = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return null;
  return { id: claims.sub, email: (claims.email as string | undefined) ?? null };
});

/** Comercio activo y rol de quien pide. Redirige a ingresar o a crear el comercio si falta. */
export const getContext = cache(async (): Promise<Context> => {
  const user = await getUser();
  if (!user) redirect("/login");

  const supabase = await createClient();
  const { data: rows, error } = await supabase
    .from("memberships")
    .select("role, business:businesses(*)")
    .eq("user_id", user.id)
    .order("created_at");
  if (error) throw error;

  let list = (rows ?? []).filter((r) => r.business) as unknown as { role: Role; business: Business }[];
  if (list.length === 0) {
    // Puede que lo hayan invitado después de su último ingreso.
    const { data: added } = await supabase.rpc("accept_invitations");
    if (!added) redirect("/onboarding");
    const again = await supabase
      .from("memberships")
      .select("role, business:businesses(*)")
      .eq("user_id", user.id)
      .order("created_at");
    list = (again.data ?? []).filter((r) => r.business) as unknown as { role: Role; business: Business }[];
    if (list.length === 0) redirect("/onboarding");
  }

  const wanted = (await cookies()).get(BUSINESS_COOKIE)?.value;
  const active = list.find((r) => r.business.id === wanted) ?? list[0];

  return {
    userId: user.id,
    email: user.email,
    role: active.role,
    business: active.business,
    businesses: list.map((r) => ({ id: r.business.id, name: r.business.name })),
  };
});

export function can(role: Role, allowed: Role[]) {
  return allowed.includes(role);
}

/** Para Server Actions: corta si el rol no alcanza. La base igual lo impide por seguridad por fila. */
export async function requireRole(allowed: Role[]) {
  const ctx = await getContext();
  if (!can(ctx.role, allowed)) throw new Error("forbidden");
  return ctx;
}
