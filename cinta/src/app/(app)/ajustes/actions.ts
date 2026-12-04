"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { put } from "@vercel/blob";
import { createClient } from "@/lib/supabase/server";
import { getContext, requireRole, type Role } from "@/lib/session";
import { isLocale, LOCALE_COOKIE } from "@/lib/i18n";
import { isCurrency, parseTax } from "@/lib/options";

export type SaveState = { status: "idle" | "saved" | "error" | "forbidden"; message?: string };

const ROLES: Role[] = ["owner", "manager", "seller"];
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const LOGO_TYPES: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };
const LOGO_MAX = 2 * 1024 * 1024;

function text(fd: FormData, key: string, max: number) {
  const v = String(fd.get(key) ?? "").trim();
  return v.length > max ? null : v;
}

/** Envuelve cada acción: un rol que no alcanza o un error de la base vuelven como estado, no como excepción. */
async function guarded(fn: () => Promise<SaveState | void>): Promise<SaveState> {
  try {
    const result = await fn();
    revalidatePath("/", "layout");
    return result ?? { status: "saved" };
  } catch (e) {
    if (e instanceof Error && e.message === "forbidden") return { status: "forbidden" };
    console.error(e);
    return { status: "error" };
  }
}

function check(error: { message: string } | null) {
  if (error) throw new Error(error.message);
}

// ---------------------------------------------------------------- tu cuenta

export async function updateProfile(_p: SaveState, fd: FormData) {
  return guarded(async () => {
    const ctx = await getContext();
    const fullName = text(fd, "full_name", 120);
    const locale = String(fd.get("locale"));
    if (fullName === null || !isLocale(locale)) return { status: "error" };
    const supabase = await createClient();
    const { error } = await supabase.from("profiles").update({ full_name: fullName || null, locale }).eq("id", ctx.userId);
    check(error);
    (await cookies()).set(LOCALE_COOKIE, locale, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  });
}

// ---------------------------------------------------------------- comercio

export async function updateBusiness(_p: SaveState, fd: FormData) {
  return guarded(async () => {
    const ctx = await requireRole(["owner"]);
    const name = text(fd, "name", 120);
    const locale = String(fd.get("locale"));
    const currency = String(fd.get("currency"));
    const units = String(fd.get("units"));
    const tax = parseTax(fd.get("tax_rate"));
    if (!name || !isLocale(locale) || !isCurrency(currency) || !["metric", "imperial"].includes(units) || tax === null) {
      return { status: "error" };
    }
    const supabase = await createClient();
    const { error } = await supabase
      .from("businesses")
      .update({
        name,
        locale,
        currency,
        units,
        tax_rate: tax,
        tax_included: fd.get("tax_included") === "on",
        hide_margins_from_sellers: fd.get("hide_margins") === "on",
      })
      .eq("id", ctx.business.id);
    check(error);
  });
}

// ---------------------------------------------------------------- marca

export async function updateBrand(_p: SaveState, fd: FormData) {
  return guarded(async () => {
    const ctx = await requireRole(["owner"]);
    const color = String(fd.get("brand_color") ?? "");
    if (!/^#[0-9a-fA-F]{6}$/.test(color)) return { status: "error" };

    const patch: { brand_color: string; logo_url?: string } = { brand_color: color };
    const file = fd.get("logo");
    if (file instanceof File && file.size > 0) {
      const ext = LOGO_TYPES[file.type];
      if (!ext) return { status: "error", message: "logoType" };
      if (file.size > LOGO_MAX) return { status: "error", message: "logoTooBig" };
      if (!process.env.BLOB_READ_WRITE_TOKEN) return { status: "error", message: "logoStorage" };
      const blob = await put(`logos/${ctx.business.id}/logo.${ext}`, file, {
        access: "public",
        addRandomSuffix: true,
        contentType: file.type,
      });
      patch.logo_url = blob.url;
    }

    const supabase = await createClient();
    const { error } = await supabase.from("businesses").update(patch).eq("id", ctx.business.id);
    check(error);
  });
}

export async function removeLogo() {
  const ctx = await requireRole(["owner"]);
  const supabase = await createClient();
  await supabase.from("businesses").update({ logo_url: null }).eq("id", ctx.business.id);
  revalidatePath("/", "layout");
}

// ---------------------------------------------------------------- sucursales

export async function addBranch(_p: SaveState, fd: FormData) {
  return guarded(async () => {
    const ctx = await requireRole(["owner"]);
    const name = text(fd, "name", 120);
    const address = text(fd, "address", 240);
    const email = text(fd, "email", 254);
    const phone = text(fd, "phone", 40);
    if (!name || address === null || email === null || phone === null) return { status: "error" };
    if (email && !EMAIL.test(email)) return { status: "error" };
    const supabase = await createClient();
    const { error } = await supabase.from("branches").insert({
      business_id: ctx.business.id,
      name,
      address: address || null,
      email: email ? email.toLowerCase() : null,
      phone: phone || null,
    });
    check(error);
  });
}

export async function removeBranch(fd: FormData) {
  const ctx = await requireRole(["owner"]);
  const supabase = await createClient();
  await supabase.from("branches").delete().eq("id", String(fd.get("id"))).eq("business_id", ctx.business.id);
  revalidatePath("/ajustes");
}

// ---------------------------------------------------------------- equipo

export async function invite(_p: SaveState, fd: FormData) {
  return guarded(async () => {
    const ctx = await requireRole(["owner"]);
    const email = String(fd.get("email") ?? "").trim().toLowerCase();
    const role = String(fd.get("role")) as Role;
    if (!EMAIL.test(email) || email.length > 254 || !ROLES.includes(role)) return { status: "error" };
    const supabase = await createClient();
    const { error } = await supabase
      .from("invitations")
      .upsert({ business_id: ctx.business.id, email, role, invited_by: ctx.userId }, { onConflict: "business_id,email" });
    check(error);
  });
}

export async function cancelInvite(fd: FormData) {
  const ctx = await requireRole(["owner"]);
  const supabase = await createClient();
  await supabase.from("invitations").delete().eq("id", String(fd.get("id"))).eq("business_id", ctx.business.id);
  revalidatePath("/ajustes");
}

export async function changeRole(fd: FormData) {
  const ctx = await requireRole(["owner"]);
  const role = String(fd.get("role")) as Role;
  const userId = String(fd.get("user_id"));
  if (!ROLES.includes(role) || userId === ctx.userId) return;
  const supabase = await createClient();
  await supabase.from("memberships").update({ role }).eq("business_id", ctx.business.id).eq("user_id", userId);
  revalidatePath("/ajustes");
}

export async function removeMember(fd: FormData) {
  const ctx = await requireRole(["owner"]);
  const userId = String(fd.get("user_id"));
  if (userId === ctx.userId) return;
  const supabase = await createClient();
  await supabase.from("memberships").delete().eq("business_id", ctx.business.id).eq("user_id", userId);
  revalidatePath("/ajustes");
}
