import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getDict } from "@/lib/i18n";
import { getUser } from "@/lib/session";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Login" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  if (await getUser()) redirect("/hoy");
  const t = await getDict();
  const { error } = await searchParams;

  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24 }}>
      <div className="stack" style={{ width: "100%", maxWidth: 400, gap: 24 }}>
        <span className="wordmark">cinta</span>
        <div className="tape" aria-hidden="true" />
        <h1>{t.login.title}</h1>
        {error && <p className="notice notice-err">{t.login.linkError}</p>}
        <LoginForm
          t={{
            email: t.login.email,
            sendLink: t.login.sendLink,
            google: t.login.google,
            or: t.login.or,
            sent: t.login.sent,
            invalidEmail: t.login.invalidEmail,
            error: t.common.error,
          }}
        />
      </div>
    </main>
  );
}
