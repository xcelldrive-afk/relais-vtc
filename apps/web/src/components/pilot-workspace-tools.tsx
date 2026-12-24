"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { currentTool, type ToolGroup } from "@/lib/pilot-workspace-tools";

/** Disclosure native : utilisable au clavier même avant l'hydratation, sans overlay. */
export function PilotWorkspaceTools({ groups, label }: { groups: readonly ToolGroup[]; label: string }) {
  const path = usePathname();
  const current = currentTool(path, groups);
  return (
    <details key={path} className="group min-w-0 rounded-2xl border border-line bg-raised">
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 rounded-2xl px-3 py-2 hover:bg-sunken [&::-webkit-details-marker]:hidden">
        <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" focusable="false">
            <rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" />
            <rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" />
          </svg>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-bold text-ink">Tous mes outils</span>
          <span className={`break-words text-xs text-muted ${current ? "block" : "hidden sm:block"}`}>{current ? `Section active : ${current.label}` : "Retrouver toutes les fonctions de ton espace"}</span>
        </span>
        <svg aria-hidden="true" focusable="false" className="relais-tools-chevron size-5 shrink-0 text-brand group-open:rotate-180" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6" /></svg>
      </summary>
      <nav aria-label={label} className={`relais-tools-panel grid min-w-0 gap-4 border-t border-hairline p-3 sm:grid-cols-2 ${groups.length > 2 ? "lg:grid-cols-4" : ""}`}>
        {groups.map(group => (
          <section key={group.label} className="min-w-0">
            <h2 className="mb-1 px-2 text-xs font-bold tracking-wide text-muted">{group.label}</h2>
            <ul className="grid gap-1">
              {group.links.map(link => {
                const active = current?.href === link.href;
                return (
                  <li key={link.href} className="min-w-0">
                    <Link href={link.href} aria-current={active ? (path === link.href ? "page" : "location") : undefined}
                      className={`relais-cockpit-nav flex min-h-11 items-center gap-2 rounded-xl px-2.5 py-2 text-sm font-semibold ${active ? "bg-brand-soft text-brand" : "text-ink hover:bg-sunken"}`}>
                      <span className="min-w-0 flex-1 break-words">{link.label}</span>
                      {active && <span className="size-2 shrink-0 rounded-full bg-brand" aria-hidden="true" />}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </nav>
    </details>
  );
}
