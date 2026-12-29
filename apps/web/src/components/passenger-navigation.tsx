"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, NavigationIcon } from "./icons";

const tabs = [{ href: "/passager", label: "Accueil", icon: "home" }, { href: "/reserver", label: "Réserver", icon: "route" }, { href: "/passager/courses", label: "Mes trajets", icon: "clock" }] as const;

/** Même navigation explicite sur ordinateur et téléphone, une seule barre visible. */
export function PassengerNavigation() {
  const path = usePathname() ?? "";
  const links = (mobile: boolean) => tabs.map((t) => {
    const active = t.href === "/passager" ? path === "/passager" : path === t.href || path.startsWith(`${t.href}/`);
    return (
      <Link key={t.href} href={t.href} aria-current={active ? (path === t.href ? "page" : "location") : undefined}
        className={mobile ? `relative grid min-h-[4.25rem] content-center justify-items-center gap-0.5 text-xs font-medium ${active ? "text-brand" : "text-muted"}` : `flex min-h-11 items-center gap-2 rounded-xl px-4 text-sm font-semibold ${active ? "bg-brand-soft text-brand" : "text-muted hover:bg-sunken hover:text-ink"}`}>
        {mobile && active && <span aria-hidden="true" className="absolute inset-x-8 top-0 h-0.5 rounded-b-full bg-brand" />}
        {mobile ? <NavigationIcon name={t.icon} active={active}/> : <Icon name={t.icon} className="size-5"/>}{t.label}
      </Link>
    );
  });
  return (
    <>
      <nav aria-label="Navigation passager, ordinateur" className="mx-auto mt-3 hidden w-full max-w-2xl flex-wrap gap-1 rounded-2xl border border-line bg-raised p-1.5 sm:flex print:hidden">{links(false)}</nav>
      <nav aria-label="Navigation passager, téléphone" className="relais-passenger-mobile-nav fixed inset-x-0 bottom-0 z-30 grid grid-cols-3 border-t border-line bg-raised px-3 pb-[env(safe-area-inset-bottom)] sm:hidden print:hidden">{links(true)}</nav>
    </>
  );
}
