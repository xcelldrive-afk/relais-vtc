import Link from "next/link";

export function NantesEmpty({ place }: { place?: string }) {
  return (
    <main className="mx-auto max-w-xl px-5 py-10">
      <section className="grid gap-4 rounded-3xl border border-hairline bg-raised p-5 sm:p-8">
        <p className="text-sm font-semibold text-brand">{place ?? "Nantes"} · Relais VTC</p>
        <h1 className="break-words text-[2rem] leading-[1.1] sm:text-[2.5rem]">Aucun chauffeur affiché pour le moment.</h1>
        <p className="text-muted">Aucune demande n’a été envoyée. Vous pouvez consulter les autres villes de l’annuaire.</p>
        <Link href="/chauffeurs" className="inline-flex min-h-12 w-fit items-center rounded-xl bg-brand px-4 font-semibold text-brand-ink">Voir les autres villes</Link>
      </section>
    </main>
  );
}
