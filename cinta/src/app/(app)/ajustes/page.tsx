import type { Metadata } from "next";
import { getContext, can, type Role } from "@/lib/session";
import { getDict, getLocale } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import { CURRENCIES } from "@/lib/options";
import { SaveForm } from "@/components/SaveForm";
import {
  updateProfile,
  updateBusiness,
  updateBrand,
  removeLogo,
  addBranch,
  removeBranch,
  invite,
  cancelInvite,
  changeRole,
  removeMember,
} from "./actions";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDict()).nav.settings };
}

type Member = { user_id: string; role: Role; profile: { full_name: string | null; email: string | null } | null };

export default async function SettingsPage() {
  const [ctx, t, locale] = await Promise.all([getContext(), getDict(), getLocale()]);
  const owner = can(ctx.role, ["owner"]);
  const b = ctx.business;
  const supabase = await createClient();

  const [profileRes, branchesRes, membersRes, invitesRes] = await Promise.all([
    supabase.from("profiles").select("full_name, locale").eq("id", ctx.userId).single(),
    supabase.from("branches").select("id, name, address, email, phone").eq("business_id", b.id).order("created_at"),
    supabase.from("memberships").select("user_id, role, profile:profiles(full_name, email)").eq("business_id", b.id).order("created_at"),
    owner
      ? supabase.from("invitations").select("id, email, role").eq("business_id", b.id).is("accepted_at", null).order("created_at")
      : Promise.resolve({ data: [] as { id: string; email: string; role: Role }[] }),
  ]);
  const branches = branchesRes.data ?? [];
  const members = (membersRes.data ?? []) as unknown as Member[];
  const invites = invitesRes.data ?? [];

  const labels = {
    save: t.common.save,
    saved: t.common.saved,
    error: t.common.error,
    forbidden: t.common.forbidden,
    messages: { logoType: t.settings.logoType, logoTooBig: t.settings.logoTooBig, logoStorage: t.settings.logoStorage },
  };
  const roles: Role[] = ["owner", "manager", "seller"];

  return (
    <div className="stack" style={{ gap: 24, maxWidth: 820 }}>
      <h1>{t.settings.title}</h1>

      <section className="card" aria-labelledby="you">
        <h2 id="you">{t.settings.you}</h2>
        <SaveForm action={updateProfile} labels={labels}>
          <div className="grid-2">
            <label className="field">
              <span>{t.settings.yourName}</span>
              <input className="input" name="full_name" maxLength={120} defaultValue={profileRes.data?.full_name ?? ""} autoComplete="name" />
            </label>
            <label className="field">
              <span>{t.settings.yourLocale}</span>
              <select className="input" name="locale" defaultValue={profileRes.data?.locale ?? locale}>
                <option value="es">{t.locales.es}</option>
                <option value="en">{t.locales.en}</option>
              </select>
            </label>
          </div>
        </SaveForm>
      </section>

      {owner && (
        <section className="card" aria-labelledby="biz">
          <h2 id="biz">{t.settings.business}</h2>
          <SaveForm action={updateBusiness} labels={labels}>
            <label className="field">
              <span>{t.onboarding.name}</span>
              <input className="input" name="name" required maxLength={120} defaultValue={b.name} />
            </label>
            <div className="grid-2">
              <label className="field">
                <span>{t.onboarding.locale}</span>
                <select className="input" name="locale" defaultValue={b.locale}>
                  <option value="es">{t.locales.es}</option>
                  <option value="en">{t.locales.en}</option>
                </select>
              </label>
              <label className="field">
                <span>{t.onboarding.currency}</span>
                <select className="input mono" name="currency" defaultValue={b.currency}>
                  {CURRENCIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>{t.onboarding.units}</span>
                <select className="input" name="units" defaultValue={b.units}>
                  <option value="metric">{t.onboarding.metric}</option>
                  <option value="imperial">{t.onboarding.imperial}</option>
                </select>
              </label>
              <label className="field">
                <span>{t.onboarding.tax}</span>
                <input className="input mono" name="tax_rate" inputMode="decimal" defaultValue={String(b.tax_rate)} />
              </label>
            </div>
            <label className="check">
              <input type="checkbox" name="tax_included" defaultChecked={b.tax_included} />
              {t.onboarding.taxIncluded}
            </label>
            <label className="check">
              <input type="checkbox" name="hide_margins" defaultChecked={b.hide_margins_from_sellers} />
              {t.settings.hideMargins}
            </label>
          </SaveForm>
        </section>
      )}

      {owner && (
        <section className="card" aria-labelledby="brand">
          <h2 id="brand">{t.settings.brand}</h2>
          <div className="row" style={{ alignItems: "center", gap: 16 }}>
            {b.logo_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={b.logo_url} alt={t.settings.logo} style={{ height: 56, maxWidth: 200, objectFit: "contain" }} />
            ) : (
              <span className="muted">{t.settings.logoHint}</span>
            )}
            {b.logo_url && (
              <form action={removeLogo}>
                <button className="btn btn-danger btn-sm" type="submit">{t.settings.removeLogo}</button>
              </form>
            )}
          </div>
          <SaveForm action={updateBrand} labels={labels}>
            <div className="grid-2">
              <label className="field">
                <span>{t.settings.uploadLogo}</span>
                <input className="input" type="file" name="logo" accept="image/png,image/jpeg,image/webp" style={{ paddingTop: 10 }} />
              </label>
              <label className="field">
                <span>{t.settings.color}</span>
                <input className="input" type="color" name="brand_color" defaultValue={b.brand_color} style={{ padding: 4 }} />
              </label>
            </div>
          </SaveForm>
        </section>
      )}

      <section className="card" aria-labelledby="branches">
        <h2 id="branches">{t.settings.branches}</h2>
        {branches.length === 0 && <p className="muted">{t.settings.noBranches}</p>}
        <ul className="stack" style={{ listStyle: "none", margin: 0, padding: 0, gap: 0 }}>
          {branches.map((br) => (
            <li key={br.id} className="row" style={{ justifyContent: "space-between", padding: "12px 0", borderBottom: "1px solid var(--line-soft)" }}>
              <span className="stack" style={{ gap: 2 }}>
                <b>{br.name}</b>
                <span className="muted" style={{ fontSize: 14 }}>{[br.address, br.phone, br.email].filter(Boolean).join(" · ")}</span>
              </span>
              {owner && branches.length > 1 && (
                <form action={removeBranch}>
                  <input type="hidden" name="id" value={br.id} />
                  <button className="btn btn-danger btn-sm" type="submit">{t.common.remove}</button>
                </form>
              )}
            </li>
          ))}
        </ul>
        {owner && (
          <SaveForm action={addBranch} labels={labels} submit={t.settings.addBranch} resetOnSave>
            <div className="grid-2">
              <label className="field">
                <span>{t.settings.branchName}</span>
                <input className="input" name="name" required maxLength={120} />
              </label>
              <label className="field">
                <span>{t.settings.branchAddress}</span>
                <input className="input" name="address" maxLength={240} autoComplete="street-address" />
              </label>
              <label className="field">
                <span>{t.settings.branchPhone}</span>
                <input className="input" name="phone" maxLength={40} type="tel" />
              </label>
              <label className="field">
                <span>{t.settings.branchEmail}</span>
                <input className="input" name="email" maxLength={254} type="email" />
              </label>
            </div>
          </SaveForm>
        )}
      </section>

      <section className="card" aria-labelledby="team">
        <h2 id="team">{t.settings.team}</h2>
        <ul className="stack" style={{ listStyle: "none", margin: 0, padding: 0, gap: 0 }}>
          {members.map((m) => {
            const me = m.user_id === ctx.userId;
            return (
              <li key={m.user_id} className="row" style={{ justifyContent: "space-between", padding: "12px 0", borderBottom: "1px solid var(--line-soft)" }}>
                <span className="stack" style={{ gap: 2 }}>
                  <b>
                    {m.profile?.full_name || m.profile?.email}
                    {me && <span className="muted" style={{ fontWeight: 400 }}> ({t.settings.youTag})</span>}
                  </b>
                  {m.profile?.full_name && <span className="muted" style={{ fontSize: 14 }}>{m.profile.email}</span>}
                </span>
                {owner && !me ? (
                  <span className="row">
                    <form action={changeRole} className="row">
                      <input type="hidden" name="user_id" value={m.user_id} />
                      <select className="input" name="role" defaultValue={m.role} aria-label={t.settings.inviteRole} style={{ width: "auto", minHeight: 44 }}>
                        {roles.map((r) => (
                          <option key={r} value={r}>{t.roles[r]}</option>
                        ))}
                      </select>
                      <button className="btn btn-sm" type="submit">{t.common.save}</button>
                    </form>
                    <form action={removeMember}>
                      <input type="hidden" name="user_id" value={m.user_id} />
                      <button className="btn btn-danger btn-sm" type="submit">{t.common.remove}</button>
                    </form>
                  </span>
                ) : (
                  <span className="chip">{t.roles[m.role]}</span>
                )}
              </li>
            );
          })}
        </ul>

        {owner && invites.length > 0 && (
          <div className="stack" style={{ gap: 8 }}>
            <h3 style={{ fontSize: 16 }}>{t.settings.pending}</h3>
            {invites.map((inv) => (
              <div key={inv.id} className="row" style={{ justifyContent: "space-between" }}>
                <span>
                  <span className="mono">{inv.email}</span> · {t.roles[inv.role as Role]}
                </span>
                <form action={cancelInvite}>
                  <input type="hidden" name="id" value={inv.id} />
                  <button className="btn btn-danger btn-sm" type="submit">{t.common.cancel}</button>
                </form>
              </div>
            ))}
          </div>
        )}

        {owner && (
          <SaveForm action={invite} labels={labels} submit={t.settings.invite} resetOnSave>
            <div className="grid-2">
              <label className="field">
                <span>{t.settings.inviteEmail}</span>
                <input className="input" name="email" type="email" required maxLength={254} />
              </label>
              <label className="field">
                <span>{t.settings.inviteRole}</span>
                <select className="input" name="role" defaultValue="seller">
                  {roles.map((r) => (
                    <option key={r} value={r}>{t.roles[r]}</option>
                  ))}
                </select>
              </label>
            </div>
            <p className="muted" style={{ fontSize: 14 }}>{t.settings.inviteHelp}</p>
          </SaveForm>
        )}
      </section>
    </div>
  );
}
