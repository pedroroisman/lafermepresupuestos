import type { Metadata } from "next";
import { getDict } from "@/lib/i18n";
import { EmptyState } from "@/components/EmptyState";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDict()).nav.calculate };
}

export default async function Page() {
  const t = await getDict();
  return (
    <div className="stack" style={{ gap: 24 }}>
      <h1>{t.nav.calculate}</h1>
      <EmptyState text={t.soon.calculate} note={t.soon.stage} />
    </div>
  );
}
