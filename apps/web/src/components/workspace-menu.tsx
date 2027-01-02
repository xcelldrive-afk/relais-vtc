import type { ReactNode } from "react";
import type { ToolGroup } from "@/lib/pilot-workspace-tools";
import { PageHead } from "./ui";
import { WorkspaceTools } from "./workspace-tools";

/** Toutes les fonctions, rangées par sujet : l'onglet Menu du téléphone. */
export function WorkspaceMenu({ title, groups, search, footer }: { title: string; groups: readonly ToolGroup[]; search?: ReactNode; footer?: ReactNode }) {
  return (
    <main className="mx-auto grid w-full max-w-5xl min-w-0 grid-cols-1 gap-6 px-4 py-6 sm:gap-8 sm:px-6">
      <PageHead title={title} lead="Retrouve les fonctions de ton espace, classées par activité." />
      <WorkspaceTools groups={groups} />
      {search && <section aria-labelledby="workspace-record-search" className="grid gap-3 rounded-2xl border border-line bg-raised p-4 sm:p-5">
        <h2 id="workspace-record-search" className="font-display text-lg font-medium">Rechercher dans mes dossiers</h2>
        <p className="text-sm text-muted">Une course, un client ou une facture : ouvre la recherche dans ton activité.</p>
        {search}
      </section>}
      {footer}
    </main>
  );
}
