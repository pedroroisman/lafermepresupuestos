"use client";

import { useActionState } from "react";
import { createBusiness, type OnboardingState } from "./actions";
import type { Dict } from "@/lib/i18n/es";

export function OnboardingForm({
  t,
  errorText,
  locale,
  currencies,
}: {
  t: Dict["onboarding"];
  errorText: string;
  locale: "es" | "en";
  currencies: readonly string[];
}) {
  const [state, action, pending] = useActionState<OnboardingState, FormData>(createBusiness, {});

  return (
    <form action={action} className="stack" style={{ gap: 20 }}>
      <label className="field">
        <span>{t.name}</span>
        <input className="input" name="name" required maxLength={120} autoFocus aria-invalid={state.error === "name"} />
      </label>
      {state.error === "name" && <p className="notice notice-err">{t.nameRequired}</p>}

      <div className="grid-2">
        <label className="field">
          <span>{t.locale}</span>
          <select className="input" name="locale" defaultValue={locale}>
            <option value="es">Castellano</option>
            <option value="en">English</option>
          </select>
        </label>
        <label className="field">
          <span>{t.currency}</span>
          <select className="input mono" name="currency" defaultValue={locale === "en" ? "USD" : "ARS"}>
            {currencies.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>{t.units}</span>
          <select className="input" name="units" defaultValue={locale === "en" ? "imperial" : "metric"}>
            <option value="metric">{t.metric}</option>
            <option value="imperial">{t.imperial}</option>
          </select>
        </label>
        <label className="field">
          <span>{t.tax}</span>
          <input className="input mono" name="tax_rate" inputMode="decimal" defaultValue={locale === "en" ? "0" : "21"} />
        </label>
      </div>

      <label className="check">
        <input type="checkbox" name="tax_included" />
        {t.taxIncluded}
      </label>

      {state.error === "save" && <p className="notice notice-err">{errorText}</p>}
      <button className="btn btn-primary" type="submit" disabled={pending}>
        {t.create}
      </button>
    </form>
  );
}
