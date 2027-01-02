"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { workspaceLinkActive, type WorkspaceLink } from "@/lib/workspace-navigation";

export function WorkspaceNav({ links, label }: { links: readonly WorkspaceLink[]; label: string }) {
  const path = usePathname();
  return (
    <nav aria-label={label} className="flex flex-wrap gap-1.5 rounded-2xl border border-line bg-raised p-1.5">
      {links.map(({ href, label }) => {
        const active = workspaceLinkActive(path, href);
        return (
          <Link key={href} href={href} aria-current={active ? (path === href ? "page" : "location") : undefined}
            className={`flex min-h-11 items-center justify-center rounded-xl px-3 text-center text-sm font-semibold ${active ? "bg-brand-soft text-brand" : "text-ink hover:bg-sunken"}`}>
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
