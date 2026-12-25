import type { Metadata } from "next";
import { RelaisLoader } from "@/components/relais-mark";
import { connection } from "next/server";
import { Suspense } from "react";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { DOC_KINDS, type DocKind } from "@/lib/drivers/document-kinds";
import { listDocuments, type DocState } from "@/lib/drivers/documents";
import { removeDocumentAction } from "./actions";
import { DocUpload } from "./doc-upload";

export const metadata: Metadata = { title: "Mes pièces" };

const STATE: Record<DocState, { label: string; tone: string }> = {
  submitted: { label: "En cours de vérification", tone: "bg-sunken" },
  approved: { label: "Validée", tone: "bg-brand-soft" },
  rejected: { label: "Refusée", tone: "bg-accent-soft" },
  expiring: { label: "À renouveler bientôt", tone: "bg-accent-soft" },
  expired: { label: "Expirée", tone: "bg-accent-soft" },
};
const day = (d: string) => new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", day: "numeric", month: "long", year: "numeric" }).format(new Date(`${d}T12:00:00Z`));

async function Content() {
  await connection();
  const id = await driverIdOrRedirect();
  const docs = await listDocuments(id);
  const byKind = new Map(docs.map((d) => [d.kind, d]));
  const approved = docs.filter((d) => d.state === "approved" || d.state === "expiring").length;
  return (
    <>
      <p className="rounded-2xl border border-line bg-raised p-4 text-sm">
        {approved} pièce{approved > 1 ? "s" : ""} validée{approved > 1 ? "s" : ""} sur {Object.keys(DOC_KINDS).length}. XCELL s&apos;en sert pour vérifier ton compte.
        Tes pièces ne sont visibles que par toi et par XCELL.
      </p>
      {(Object.entries(DOC_KINDS) as [DocKind, string][]).map(([kind, label]) => {
        const d = byKind.get(kind);
        const st = d ? STATE[d.state] : null;
        return (
          <section key={kind} aria-labelledby={`p-${kind}`} className="flex flex-col gap-3 rounded-2xl border border-line bg-raised p-4">
            <div className="flex items-start justify-between gap-2">
              <h2 id={`p-${kind}`} className="font-semibold">{label}</h2>
              <span className={`rounded-lg px-2 py-1 text-xs font-semibold ${st?.tone ?? "bg-sunken"}`}>{st?.label ?? "À envoyer"}</span>
            </div>
            {d && (
              <div className="flex flex-col gap-1 text-sm">
                {d.expiresOn && <p>Valable jusqu&apos;au {day(d.expiresOn)}</p>}
                {d.state === "rejected" && d.note && <p className="rounded-xl bg-accent-soft p-2">Motif : {d.note}</p>}
                <div className="flex flex-wrap gap-2">
                  <a href={`/espace/pieces/${d.id}`} target="_blank" rel="noreferrer" className="flex min-h-11 items-center rounded-xl border border-line px-3 font-semibold">Voir</a>
                  {d.status !== "approved" && (
                    <form action={removeDocumentAction.bind(null, d.id)}>
                      <button type="submit" className="min-h-11 rounded-xl border border-line px-3 font-semibold">Retirer</button>
                    </form>
                  )}
                </div>
              </div>
            )}
            {(!d || d.state !== "submitted") && <DocUpload kind={kind} label={label} hasDoc={Boolean(d)} />}
          </section>
        );
      })}
    </>
  );
}

export default function PiecesPage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-5 py-8">
      <h1 className="font-display text-3xl font-bold">Mes pièces</h1>
      <Suspense fallback={<RelaisLoader />}>
        <Content />
      </Suspense>
    </main>
  );
}
