import type { Metadata } from "next";
import { RelaisLoader } from "@/components/relais-mark";
import { connection } from "next/server";
import { Suspense } from "react";
import { adminIdOrNotFound } from "@/lib/admin-guard";
import { listAllFeedback } from "@/lib/feedback";
import { handleFeedbackAction } from "./actions";

export const metadata: Metadata = { title: "Retours des testeurs", robots: { index: false } };

const KIND_LABELS = { bug: "Problème", idee: "Idée", question: "Question" } as const;
const when = (d: Date) => new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(d);

async function Content({ searchParams }: { searchParams: Promise<{ fait?: string; erreur?: string }> }) {
  await connection();
  const adminId = await adminIdOrNotFound();
  const [list, sp] = await Promise.all([listAllFeedback(adminId), searchParams]);
  const open = list.filter((f) => f.status === "nouveau").length;
  return (
    <>
      {sp.fait && <p role="status" className="rounded-2xl bg-brand-soft p-4 font-semibold">Retour traité : l&apos;auteur est prévenu.</p>}
      {sp.erreur && <p role="alert" className="rounded-2xl bg-accent-soft p-4 font-semibold">Réponse : 500 caractères au plus.</p>}
      <p>{open === 0 ? "Aucun retour en attente." : `${open} retour${open > 1 ? "s" : ""} en attente.`}</p>
      <ul className="flex flex-col gap-2">
        {list.map((f) => (
          <li key={f.id} className={`flex flex-col gap-2 rounded-2xl p-4 text-sm ${f.status === "nouveau" ? "bg-raised" : "bg-sunken"}`}>
            <p className="text-muted">
              {KIND_LABELS[f.kind]} · {f.author} · {when(f.createdAt)}
              {f.page && ` · ${f.page}`}
            </p>
            <p className="whitespace-pre-line">{f.message}</p>
            {f.status === "traite" ? (
              <p className="text-muted">Traité{f.answer ? ` : ${f.answer}` : ""}</p>
            ) : (
              <form action={handleFeedbackAction} className="flex flex-col gap-2 sm:flex-row">
                <input type="hidden" name="id" value={f.id} />
                <input name="answer" maxLength={500} placeholder="Réponse courte (facultative)" aria-label="Réponse"
                  className="min-h-11 grow rounded-xl border border-line bg-raised px-3" />
                <button type="submit" className="min-h-11 rounded-xl border border-line px-4 font-semibold">Marquer traité</button>
              </form>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}

export default function AdminFeedbackPage({ searchParams }: { searchParams: Promise<{ fait?: string; erreur?: string }> }) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-5 px-5 py-8">
      <h1 className="break-words text-[2rem] leading-[1.1] sm:text-[2.5rem]">Retours des testeurs</h1>
      <Suspense fallback={<RelaisLoader />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
