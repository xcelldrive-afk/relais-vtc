"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { isFullScreen } from "@/lib/full-screen";
import { currentTool, type ToolGroup } from "@/lib/pilot-workspace-tools";
import { workspaceLinkActive } from "@/lib/workspace-navigation";
import { Chevron, Icon, NavigationIcon, workspaceGroupIcon, type IconName } from "./icons";
import { RelaisMark } from "./relais-mark";

export type MainLink = { href: string; label: string; icon: IconName };

/** Cadre des espaces connectés : menu latéral sur ordinateur, barre du bas sur téléphone, rien en plein écran. */
export function WorkspaceShell({ home, name, main, groups, label, menuHref, actions, children }: {
  home: string; name: string; main: readonly MainLink[]; groups: readonly ToolGroup[]; label: string; menuHref: string; actions: ReactNode; children: ReactNode;
}) {
  const path = usePathname();
  if (isFullScreen(path)) return <>{children}</>;
  const tool = currentTool(path, groups);
  // Une seule destination active : l'outil précis d'abord, sinon l'onglet principal.
  const active = (href: string) => !tool && workspaceLinkActive(path, href);
  const mark = (href: string) => (path === href ? "page" as const : "location" as const);
  const inTabs = main.find((l) => workspaceLinkActive(path, l.href));
  return (
    <div className="lg:grid lg:grid-cols-[16rem_minmax(0,1fr)]">
      <aside className="hidden border-r border-line bg-raised lg:block print:hidden">
        <div className="sticky top-0 flex max-h-dvh flex-col overflow-y-auto px-3 py-5">
          <Link href={home} className="mb-6 flex min-h-11 items-center gap-3 px-3 font-display text-lg font-medium"><RelaisMark />{name}</Link>
          <nav aria-label={label} className="grid gap-0.5">
            {main.map((l) => (
              <Link key={l.href} href={l.href} aria-current={active(l.href) ? mark(l.href) : undefined}
                className={`flex min-h-11 items-center gap-3 rounded-xl px-3 font-medium ${active(l.href) ? "bg-brand-soft text-brand" : "text-ink hover:bg-sunken"}`}>
                <Icon name={l.icon} />{l.label}
              </Link>
            ))}
          </nav>
          <div className="mt-5 grid gap-0.5 border-t border-hairline pt-5">
            {groups.map((g) => (
              <details key={`${g.label}-${path}`} open={g.links.some((l) => l.href === tool?.href)} className="group">
                <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between rounded-xl px-3 text-sm font-medium text-muted hover:bg-sunken hover:text-ink [&::-webkit-details-marker]:hidden">
                  <span className="flex min-w-0 items-center gap-2"><Icon name={workspaceGroupIcon(g.label)} className="size-[1.125rem] text-brand"/><span className="break-words">{g.label}</span></span><Chevron className="motion-safe:transition-transform group-open:rotate-90" />
                </summary>
                <nav aria-label={g.label} className="grid gap-0.5 pb-2">
                  {g.links.map((l) => (
                    <Link key={l.href} href={l.href} prefetch={false} aria-current={l.href === tool?.href ? mark(l.href) : undefined}
                      className={`flex min-h-10 items-center rounded-xl px-3 text-sm ${l.href === tool?.href ? "bg-brand-soft font-medium text-brand" : "text-ink hover:bg-sunken"}`}>
                      {l.label}
                    </Link>
                  ))}
                </nav>
              </details>
            ))}
          </div>
        </div>
      </aside>
      <div className="relais-shell min-w-0">
        <header className="mx-auto flex min-h-14 w-full max-w-5xl items-center justify-between gap-2 px-4 sm:px-6 lg:justify-end lg:pt-3 print:hidden">
          <Link href={home} aria-label={`${name}, accueil`} className="flex min-h-11 min-w-0 items-center gap-2.5 font-display text-lg font-medium lg:hidden"><RelaisMark size={30} /><span className="truncate">{name}</span></Link>
          <div className="flex items-center">{actions}</div>
        </header>
        {children}
      </div>
      <nav aria-label={`${label}, téléphone`} style={{ gridTemplateColumns: `repeat(${main.length + 1}, minmax(0, 1fr))` }}
        className="relais-workspace-mobile-nav fixed inset-x-0 bottom-0 z-40 grid border-t border-line bg-raised px-1 pb-[env(safe-area-inset-bottom)] lg:hidden print:hidden">
        {[...main, { href: menuHref, label: "Menu", icon: "menu" as const }].map((l) => {
          const on = l.href === menuHref ? !inTabs : inTabs?.href === l.href;
          return (
            <Link key={l.href} href={l.href} aria-current={on ? mark(l.href) : undefined}
              className={`relative grid min-h-[4.25rem] content-center justify-items-center gap-0.5 text-[0.6875rem] font-medium ${on ? "text-brand" : "text-muted"}`}>
              {on && <span aria-hidden="true" className="absolute inset-x-5 top-0 h-0.5 rounded-b-full bg-brand" />}
              <NavigationIcon name={l.icon} active={on}/>{l.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
