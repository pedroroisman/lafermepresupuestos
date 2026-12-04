import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Llega desde el enlace por email o desde Google con un código de un solo uso.
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  if (!code) return NextResponse.redirect(`${origin}/login?error=link`);

  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) return NextResponse.redirect(`${origin}/login?error=link`);

  // Si alguien lo invitó con este email, entra directo a ese comercio.
  await supabase.rpc("accept_invitations");
  return NextResponse.redirect(`${origin}/hoy`);
}
