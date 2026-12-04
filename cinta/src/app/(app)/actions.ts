"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getContext, BUSINESS_COOKIE } from "@/lib/session";

export async function switchBusiness(formData: FormData) {
  const ctx = await getContext();
  const id = String(formData.get("business_id"));
  // Solo se puede elegir un comercio del que ya sos parte.
  if (ctx.businesses.some((b) => b.id === id)) {
    (await cookies()).set(BUSINESS_COOKIE, id, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax", httpOnly: true });
  }
  redirect("/hoy");
}
