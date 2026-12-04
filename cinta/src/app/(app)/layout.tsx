import { getContext } from "@/lib/session";
import { getDict } from "@/lib/i18n";
import { SideLinks, TabLinks, type NavItem } from "@/components/NavLinks";
import { BusinessSwitch } from "@/components/BusinessSwitch";
import s from "@/components/Shell.module.css";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const [ctx, t] = await Promise.all([getContext(), getDict()]);

  const work: NavItem[] = [
    { href: "/hoy", label: t.nav.today, icon: "hoy" },
    { href: "/presupuestos", label: t.nav.quotes, icon: "presupuestos" },
    { href: "/calcular", label: t.nav.calculate, icon: "calcular" },
    { href: "/clientes", label: t.nav.clients, icon: "clientes" },
    { href: "/resumen", label: t.nav.summary, icon: "resumen" },
  ];
  const settings: NavItem = { href: "/ajustes", label: t.nav.settings, icon: "ajustes" };
  // En el teléfono: las cuatro tareas del día y ajustes; el resumen queda en la web.
  const tabs = [work[0], work[1], work[2], work[3], settings];

  return (
    <div className={s.shell}>
      <nav className={s.side} aria-label={t.nav.main}>
        <div className={s.brand}>
          <span className="wordmark" style={{ color: "var(--paper)" }}>cinta</span>
          <span className={s.business}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {ctx.business.logo_url && <img src={ctx.business.logo_url} alt="" />}
            {ctx.business.name}
          </span>
        </div>
        {ctx.businesses.length > 1 && <BusinessSwitch current={ctx.business.id} options={ctx.businesses} />}
        <SideLinks items={work} />
        <div className={s.bottom}>
          <SideLinks items={[settings]} />
          <form action="/auth/signout" method="post">
            <button className={s.signout} type="submit">{t.common.signOut}</button>
          </form>
        </div>
      </nav>
      <main className={s.main}>{children}</main>
      <nav className={s.tabs} aria-label={t.nav.main}>
        <TabLinks items={tabs} />
      </nav>
    </div>
  );
}
