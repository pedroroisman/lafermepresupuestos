"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { icons, type IconName } from "./icons";
import s from "./Shell.module.css";

export type NavItem = { href: string; label: string; icon: IconName };

function isActive(path: string, href: string) {
  return path === href || path.startsWith(href + "/");
}

export function SideLinks({ items }: { items: NavItem[] }) {
  const path = usePathname();
  return items.map((it) => {
    const Icon = icons[it.icon];
    const active = isActive(path, it.href);
    return (
      <Link key={it.href} href={it.href} className={`${s.link} ${active ? s.active : ""}`} aria-current={active ? "page" : undefined}>
        <Icon />
        {it.label}
      </Link>
    );
  });
}

export function TabLinks({ items }: { items: NavItem[] }) {
  const path = usePathname();
  return items.map((it) => {
    const Icon = icons[it.icon];
    const active = isActive(path, it.href);
    return (
      <Link key={it.href} href={it.href} className={`${s.tab} ${active ? s.tabActive : ""}`} aria-current={active ? "page" : undefined}>
        <Icon />
        {it.label}
      </Link>
    );
  });
}
