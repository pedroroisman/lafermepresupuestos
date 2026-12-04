import { redirect } from "next/navigation";
import { getDict, getLocale } from "@/lib/i18n";
import { getUser } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { CURRENCIES } from "@/lib/options";
import { OnboardingForm } from "./OnboardingForm";

export default async function OnboardingPage() {
  const user = await getUser();
  if (!user) redirect("/login");

  const supabase = await createClient();
  const { count } = await supabase
    .from("memberships")
    .select("business_id", { count: "exact", head: true })
    .eq("user_id", user.id);
  if (count) redirect("/hoy");

  const [t, locale] = await Promise.all([getDict(), getLocale()]);

  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24 }}>
      <div className="stack" style={{ width: "100%", maxWidth: 560, gap: 24 }}>
        <span className="wordmark">cinta</span>
        <div className="tape" aria-hidden="true" style={{ width: "25%" }} />
        <h1 style={{ fontSize: 40 }}>{t.onboarding.title}</h1>
        <OnboardingForm t={t.onboarding} errorText={t.common.error} locale={locale} currencies={CURRENCIES} />
      </div>
    </main>
  );
}
