"use client";

import { switchBusiness } from "@/app/(app)/actions";
import s from "./Shell.module.css";

export function BusinessSwitch({ current, options }: { current: string; options: { id: string; name: string }[] }) {
  return (
    <form action={switchBusiness} className={s.switch}>
      <select
        name="business_id"
        defaultValue={current}
        aria-label="Comercio"
        onChange={(e) => e.currentTarget.form?.requestSubmit()}
      >
        {options.map((o) => (
          <option key={o.id} value={o.id}>{o.name}</option>
        ))}
      </select>
    </form>
  );
}
