import { btn, group } from "@/components/ui";
import type { Metadata } from "next";
import { RelaisLoader } from "@/components/relais-mark";
import { connection } from "next/server";
import { Suspense } from "react";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { DOC_KINDS, type DocKind } from "@/lib/drivers/document-kinds";
import { listDocuments, driverDocumentUploadEnabled, type DocState } from "@/lib/drivers/documents";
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
  const canUpload=driverDocumentUploadEnabled();
  const byKind = new Map(docs.map((d) => [d.kind, d]));
  const approved = docs.filter((d) => d.state === "approved" || d.state === "expiring").length;
  return (
    <>
      <p className="text-muted">
        {approved} pièce{approved > 1 ? "s" : ""} validée{approved > 1 ? "s" : ""} sur {Object.keys(DOC_KINDS).length}. XCELL s&apos;en sert pour vérifier ton compte.
        Tes pièces ne sont visibles que par toi et par XCELL.
      </p>
      {!canUpload&&<p role="status" className="rounded-2xl bg-accent-soft p-3 text-sm">Le dépôt de justificatifs n’est pas encore ouvert. N’envoie pas de pièce réelle pendant la recette.</p>}
      <ul className={group}>
      {(Object.entries(DOC_KINDS) as [DocKind, string][]).map(([kind, label]) => {
        const d = byKind.get(kind);
        const st = d ? STATE[d.state] : null;
        return (
          <li key={kind}>
            <details open={d?.state === "rejected" || d?.state === "expired"}>
              <summary className="mr-4 min-h-14 cursor-pointer py-3 pl-4">
                <span className="flex min-h-8 flex-wrap items-center justify-between gap-x-3 gap-y-1">
                  <span className="font-medium">{label}</span>
                  <span className={st ? `rounded-lg px-2.5 py-1 text-sm ${st.tone}` : "text-sm text-muted"}>{st?.label ?? "À envoyer"}</span>
                </span>
              </summary>
              <div className="grid gap-4 px-4 pb-5">
                {d && (
                  <div className="grid gap-2 text-sm">
                    {d.expiresOn && <p>Valable jusqu&apos;au {day(d.expiresOn)}</p>}
                    {d.state === "rejected" && d.note && <p className="rounded-xl bg-accent-soft p-3">Motif : {d.note}</p>}
                    <div className="flex flex-wrap gap-2">
                      <a href={`/espace/pieces/${d.id}`} className={btn.secondary}>Télécharger</a>
                      {d.status !== "approved" && (
                        <form action={removeDocumentAction.bind(null, d.id)}>
                          <button type="submit" className={btn.secondary}>Retirer</button>
                        </form>
                      )}
                    </div>
                  </div>
                )}
                {canUpload && (!d || d.state !== "submitted") && <DocUpload kind={kind} label={label} hasDoc={Boolean(d)} />}
              </div>
            </details>
          </li>
        );
      })}
      </ul>
    </>
  );
}

export default function PiecesPage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-5 py-8">
      <h1 className="break-words text-[2rem] leading-[1.1] sm:text-[2.5rem]">Mes pièces</h1>
      <Suspense fallback={<RelaisLoader />}>
        <Content />
      </Suspense>
    </main>
  );
}
