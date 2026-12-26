import type { Metadata } from "next";
import { RelaisLoader } from "@/components/relais-mark";
import { connection } from "next/server";
import { Suspense } from "react";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { listMyReviews } from "@/lib/reviews";
import { showReviewsAction } from "./actions";

export const metadata: Metadata = { title: "Mes avis" };
const when = (d: Date) => new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "long", year: "numeric" }).format(d);
const stars = (n: number) => "★".repeat(n) + "☆".repeat(5 - n);

async function Content() {
  await connection();
  const id = await driverIdOrRedirect();
  const { reviews, summary, show } = await listMyReviews(id);
  return (
    <>
      <section className="flex flex-col gap-2 rounded-2xl border border-line bg-raised p-4">
        <p className="font-display text-2xl font-bold">{summary ? `${String(summary.average).replace(".", ",")} / 5` : "Pas encore d'avis"}</p>
        {summary && <p className="text-muted">{summary.count} avis vérifié{summary.count > 1 ? "s" : ""}</p>}
        <p className="text-sm text-muted">
          Après chaque course terminée, ton client peut noter la course depuis son lien de suivi (une fois, dans les 30 jours). Tu ne peux ni modifier ni supprimer un avis ;
          XCELL peut masquer un avis illicite (injure, données personnelles…).
        </p>
      </section>
      <section className="flex flex-col gap-2 rounded-2xl border border-line bg-raised p-4">
        <h2 className="font-semibold">Sur ta page de réservation</h2>
        <p className="text-sm text-muted">
          {show ? "Tes avis sont publiés sur ta page, tous, du plus récent au plus ancien." : "Tes avis ne sont pas publiés. Si tu les publies, ils le sont tous : on ne choisit pas les meilleurs."}
        </p>
        <form action={showReviewsAction.bind(null, !show)}>
          <button type="submit" className={`min-h-11 rounded-xl px-4 font-semibold ${show ? "border border-line" : "bg-brand text-brand-ink"}`}>
            {show ? "Retirer mes avis de ma page" : "Publier mes avis sur ma page"}
          </button>
        </form>
      </section>
      {reviews.length > 0 && (
        <ul className="flex flex-col gap-2">
          {reviews.map((r) => (
            <li key={r.id} className={`flex flex-col gap-1 rounded-2xl p-4 ${r.hidden ? "bg-sunken" : "bg-raised"}`}>
              <div className="flex items-center justify-between gap-2">
                <span aria-label={`${r.rating} sur 5`} className="text-lg text-accent">{stars(r.rating)}</span>
                <span className="text-xs text-muted">{when(r.createdAt)} · {r.reference}</span>
              </div>
              {r.comment && <p>{r.comment}</p>}
              <p className="text-sm text-muted">{r.name ?? "Client"}</p>
              {r.hidden && <p className="text-sm font-semibold">Masqué par XCELL : {r.hidden}</p>}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export default function ReviewsPage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-5 py-8">
      <h1 className="break-words text-[2rem] leading-[1.1] sm:text-[2.5rem]">Mes avis</h1>
      <Suspense fallback={<RelaisLoader />}>
        <Content />
      </Suspense>
    </main>
  );
}
