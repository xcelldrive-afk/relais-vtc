import type { Metadata } from "next";
import { RelaisLoader } from "@/components/relais-mark";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { listDriversForAdmin } from "@/lib/admin";
import { adminIdOrNotFound } from "@/lib/admin-guard";
import { DOC_KINDS, type DocKind } from "@/lib/drivers/document-kinds";
import { listDocuments, type DocState } from "@/lib/drivers/documents";
import { reviewDocumentAction } from "./actions";

export const metadata: Metadata = { title: "Pièces du chauffeur", robots: { index: false } };

const STATE: Record<DocState, string> = {
  submitted: "À vérifier", approved: "Validée", rejected: "Refusée", expiring: "Expire dans 30 jours ou moins", expired: "Expirée",
};
const FEEDBACK: Record<string, string> = { valide: "Pièce validée. Le chauffeur est prévenu.", refuse: "Pièce refusée. Le chauffeur est prévenu, avec le motif." };
const ERRORS: Record<string, string> = { note: "Indique le motif du refus (300 caractères au plus).", not_found: "Pièce introuvable." };
const day = (d: string) => new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" }).format(new Date(`${d}T12:00:00Z`));
const when = (d: Date) => new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(d);

async function Content({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ fait?: string; erreur?: string }> }) {
  await connection();
  const adminId = await adminIdOrNotFound();
  const { id } = await params;
  const { fait, erreur } = await searchParams;
  const driver = (await listDriversForAdmin(adminId)).find((d) => d.id === id);
  if (!driver) notFound();
  const docs = await listDocuments(adminId, new Date(), id);
  const byKind = new Map(docs.map((d) => [d.kind, d]));
  return (
    <>
      <h1 className="font-display text-3xl font-bold">{driver.company}</h1>
      <p className="text-muted">{driver.name} · pièces justificatives</p>
      {fait && FEEDBACK[fait] && <p role="status" className="rounded-2xl bg-brand-soft p-4 font-semibold">{FEEDBACK[fait]}</p>}
      {erreur && ERRORS[erreur] && <p role="alert" className="rounded-2xl bg-accent-soft p-4 font-semibold">{ERRORS[erreur]}</p>}
      <ul className="flex flex-col gap-3">
        {(Object.entries(DOC_KINDS) as [DocKind, string][]).map(([kind, label]) => {
          const d = byKind.get(kind);
          return (
            <li key={kind} className="flex flex-col gap-2 rounded-2xl border border-line bg-raised p-4">
              <div className="flex items-start justify-between gap-2">
                <p className="font-semibold">{label}</p>
                <span className="rounded-lg bg-sunken px-2 py-1 text-xs font-semibold">{d ? STATE[d.state] : "Pas envoyée"}</span>
              </div>
              {d && (
                <>
                  <p className="text-sm text-muted">
                    Envoyée le {when(d.uploadedAt)}{d.expiresOn ? ` · valable jusqu'au ${day(d.expiresOn)}` : " · sans date de fin"}
                    {d.note ? ` · motif : ${d.note}` : ""}
                  </p>
                  <a href={`/espace/pieces/${d.id}`} target="_blank" rel="noreferrer" className="flex min-h-11 items-center self-start rounded-xl border border-line px-3 text-sm font-semibold">
                    Ouvrir la pièce
                  </a>
                  {d.status === "submitted" && (
                    <form action={reviewDocumentAction.bind(null, id)} className="flex flex-col gap-2">
                      <input type="hidden" name="docId" value={d.id} />
                      <label className="flex flex-col gap-1 text-sm">
                        <span className="font-semibold text-muted">Motif (obligatoire pour un refus)</span>
                        <input name="note" maxLength={300} className="min-h-11 rounded-xl border border-line bg-raised px-3 text-base" />
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <button type="submit" name="decision" value="valider" className="min-h-11 rounded-xl bg-brand px-3 font-bold text-brand-ink">Valider</button>
                        <button type="submit" name="decision" value="refuser" className="min-h-11 rounded-xl border border-line px-3 font-semibold">Refuser</button>
                      </div>
                    </form>
                  )}
                </>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}

export default function DriverDocsAdminPage(props: { params: Promise<{ id: string }>; searchParams: Promise<{ fait?: string; erreur?: string }> }) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-5 py-6">
      <Link href="/admin/chauffeurs" className="min-h-11 content-center text-sm font-semibold text-brand">← Chauffeurs</Link>
      <Suspense fallback={<RelaisLoader />}>
        <Content {...props} />
      </Suspense>
    </main>
  );
}
