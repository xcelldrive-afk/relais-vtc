"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "./icons";

const tabs = [{ href: "/passager", label: "Accueil", icon: "home" }, { href: "/reserver", label: "Réserver", icon: "route" }, { href: "/passager/courses", label: "Mes trajets", icon: "clock" }] as const;

/** Barre du bas sur téléphone. Sur ordinateur, l'en-tête du site et les liens de la page suffisent. */
export function PassengerNavigation() {
  const path = usePathname() ?? "";
  return (
    <nav aria-label="Navigation passager" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-3 border-t border-line bg-raised px-3 pb-[env(safe-area-inset-bottom)] sm:hidden print:hidden">
      {tabs.map((t) => {
        const active = t.href === "/passager" ? path === "/passager" : path === t.href || path.startsWith(`${t.href}/`);
        return (
          <Link key={t.href} href={t.href} aria-current={active ? "page" : undefined}
            className={`relative grid min-h-15 content-center justify-items-center gap-1 text-xs font-medium ${active ? "text-brand" : "text-muted"}`}>
            {active && <span aria-hidden="true" className="absolute inset-x-8 top-0 h-0.5 rounded-b-full bg-brand" />}
            <Icon name={t.icon} className="size-[1.375rem]" />{t.label}
          </Link>
        );
      })}
    </nav>
  );
}
