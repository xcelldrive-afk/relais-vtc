import type { Metadata } from "next";
import { RelaisLoader } from "@/components/relais-mark";
import { connection } from "next/server";
import { Suspense } from "react";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { listMyFeedback } from "@/lib/feedback";
import { FeedbackForm } from "./feedback-form";

export const metadata: Metadata = { title: "Un problème ? Une idée ?" };

const KIND_LABELS = { bug: "Problème", idee: "Idée", question: "Question" } as const;
const day = (d: Date) => new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "2-digit", month: "2-digit" }).format(d);

async function Content({ searchParams }: { searchParams: Promise<{ page?: string; envoye?: string }> }) {
  await connection();
  const id = await driverIdOrRedirect();
  const [mine, sp] = await Promise.all([listMyFeedback(id), searchParams]);
  const page = typeof sp.page === "string" && sp.page.startsWith("/") && !sp.page.startsWith("//") ? sp.page.slice(0, 200) : null;
  return (
    <>
      {sp.envoye && (
        <p role="status" className="rounded-2xl bg-brand-soft p-4 font-semibold">
          Merci ! XCELL a reçu ton message et te répondra ici.
        </p>
      )}
      <FeedbackForm page={page} />
      {mine.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="font-semibold">Mes messages</h2>
          <ul className="flex flex-col gap-2">
            {mine.map((f) => (
              <li key={f.id} className="rounded-2xl border border-line bg-raised p-4 text-sm">
                <p className="text-muted">
                  {KIND_LABELS[f.kind]} · {day(f.createdAt)} · {f.status === "traite" ? "traité" : "en attente"}
                </p>
                <p className="mt-1 whitespace-pre-line">{f.message}</p>
                {f.answer && <p className="mt-2 rounded-xl bg-brand-soft p-3">Réponse de XCELL : {f.answer}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

export default function FeedbackPage({ searchParams }: { searchParams: Promise<{ page?: string; envoye?: string }> }) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-5 py-8">
      <h1 className="break-words text-[2rem] leading-[1.1] sm:text-[2.5rem]">Un problème ? Une idée ?</h1>
      <p className="text-muted">Tu testes Relais VTC : dis-nous ce qui ne marche pas ou ce qui manque. Chaque message est lu.</p>
      <Suspense fallback={<RelaisLoader />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
