import type { ReactNode } from "react";
import type { ToolGroup } from "@/lib/pilot-workspace-tools";
import { group, PageHead, Row } from "./ui";

/** Toutes les fonctions, rangées par sujet : l'onglet Menu du téléphone. */
export function WorkspaceMenu({ title, groups, search, footer }: { title: string; groups: readonly ToolGroup[]; search?: ReactNode; footer?: ReactNode }) {
  return (
    <main className="mx-auto grid w-full max-w-5xl grid-cols-1 gap-8 px-4 py-6 sm:px-6">
      <PageHead title={title} />
      {search}
      <div className="grid grid-cols-1 items-start gap-x-6 gap-y-8 md:grid-cols-2">
        {groups.map((g) => (
          <nav key={g.label} aria-label={g.label} className="grid gap-3">
            <h2 className="text-lg">{g.label}</h2>
            <div className={group}>{g.links.map((l) => <Row key={l.href} href={l.href} prefetch={false}>{l.label}</Row>)}</div>
          </nav>
        ))}
      </div>
      {footer}
    </main>
  );
}
