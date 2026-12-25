import type { Metadata } from "next";
import { RelaisLoader } from "@/components/relais-mark";
import { connection } from "next/server";
import { Suspense } from "react";
import { listRecentReviews } from "@/lib/admin";
import { adminIdOrNotFound } from "@/lib/admin-guard";
import { hideReviewAction } from "./actions";

export const metadata: Metadata = { title: "Avis", robots: { index: false } };
const when = (d: Date) => new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "short", year: "numeric" }).format(d);

async function Content({ searchParams }: { searchParams: Promise<{ fait?: string; erreur?: string }> }) {
  await connection();
  const adminId = await adminIdOrNotFound();
  const { fait, erreur } = await searchParams;
  const reviews = await listRecentReviews(adminId);
  return (
    <>
      {fait && <p role="status" className="rounded-2xl bg-brand-soft p-4 font-semibold">Avis masqué. Le motif est journalisé.</p>}
      {erreur && <p role="alert" className="rounded-2xl bg-accent-soft p-4 font-semibold">Indique le motif (200 caractères au plus).</p>}
      <p className="text-sm text-muted">
        Masquer seulement un avis illicite : injure, propos discriminatoires, données personnelles, avis sans rapport avec la course. Un avis négatif mais
        honnête reste publié.
      </p>
      {reviews.length === 0 ? (
        <p className="rounded-2xl border border-line bg-raised p-4 text-muted">Pas encore d&apos;avis.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {reviews.map((r) => (
            <li key={r.id} className={`flex flex-col gap-2 rounded-2xl p-4 ${r.hidden ? "bg-sunken" : "bg-raised"}`}>
              <p className="text-sm text-muted">{r.driver} · {r.reference} · {when(r.createdAt)} · {r.rating}/5 · {r.name ?? "Client"}</p>
              {r.comment && <p>{r.comment}</p>}
              {r.hidden ? (
                <p className="text-sm font-semibold">Masqué : {r.hidden}</p>
              ) : (
                <form action={hideReviewAction} className="flex flex-col gap-2 sm:flex-row">
                  <input type="hidden" name="id" value={r.id} />
                  <input name="reason" maxLength={200} placeholder="Motif du masquage" aria-label="Motif du masquage" className="min-h-11 flex-1 rounded-xl border border-line bg-raised px-3" />
                  <button type="submit" className="min-h-11 rounded-xl border border-line px-3 font-semibold">Masquer</button>
                </form>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export default function AdminReviewsPage({ searchParams }: { searchParams: Promise<{ fait?: string; erreur?: string }> }) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-5 py-6">
      <h1 className="break-words text-[2rem] leading-[1.1] sm:text-[2.5rem]">Avis clients</h1>
      <Suspense fallback={<RelaisLoader />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
