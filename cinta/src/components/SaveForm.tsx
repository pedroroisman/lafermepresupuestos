"use client";

import { useActionState, useEffect, useRef, type ReactNode } from "react";
import type { SaveState } from "@/app/(app)/ajustes/actions";

type Labels = { save: string; saved: string; error: string; forbidden: string; messages?: Record<string, string> };

/** Formulario con botón Guardar y aviso de resultado. */
export function SaveForm({
  action,
  labels,
  children,
  submit,
  resetOnSave = false,
}: {
  action: (prev: SaveState, fd: FormData) => Promise<SaveState>;
  labels: Labels;
  children: ReactNode;
  submit?: string;
  resetOnSave?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, { status: "idle" });
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (resetOnSave && state.status === "saved") ref.current?.reset();
  }, [state, resetOnSave]);
  const msg =
    state.status === "saved"
      ? labels.saved
      : state.status === "forbidden"
        ? labels.forbidden
        : state.status === "error"
          ? (state.message && labels.messages?.[state.message]) || labels.error
          : null;

  return (
    <form ref={ref} action={formAction} className="stack">
      {children}
      <div className="row">
        <button className="btn btn-primary btn-sm" type="submit" disabled={pending}>
          {submit ?? labels.save}
        </button>
        {msg && (
          <span role="status" className={`notice rise ${state.status === "saved" ? "notice-ok" : "notice-err"}`} style={{ padding: "8px 12px" }}>
            {msg}
          </span>
        )}
      </div>
    </form>
  );
}
