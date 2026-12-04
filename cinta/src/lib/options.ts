export const CURRENCIES = ["USD", "ARS", "MXN", "EUR", "CLP", "COP", "UYU", "PEN", "BRL", "CAD", "GBP"] as const;

export function isCurrency(v: string): v is (typeof CURRENCIES)[number] {
  return (CURRENCIES as readonly string[]).includes(v);
}

export function parseTax(raw: FormDataEntryValue | null): number | null {
  const n = Number(String(raw ?? "0").replace(",", "."));
  return Number.isFinite(n) && n >= 0 && n < 100 ? Math.round(n * 100) / 100 : null;
}
