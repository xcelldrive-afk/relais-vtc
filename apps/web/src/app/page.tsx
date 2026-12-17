import type { Metadata } from "next";
import Link from "next/link";
import { currentSeoPolicy, publicPageMetadata } from "@/lib/seo-policy";

export const metadata: Metadata = publicPageMetadata(currentSeoPolicy(), "/");

const pillars = [
  {
    title: "Ton espace, à ton nom",
    text: "Ta page de réservation, tes clients, ton agenda synchronisé avec Google Agenda, ton véhicule, tes tarifs et le prix de tes options.",
  },
  {
    title: "Partage tes courses",
    text: "Tu ne peux pas assurer une course ? Partage-la à un collègue de confiance et touche une commission que tu fixes, de 5 à 20 %.",
  },
  {
    title: "Des partenaires qui t'apportent des clients",
    text: "Hôtels, restaurants, agences, concessionnaires, EHPAD, campings : ils réservent pour leurs clients, tu roules.",
  },
];

const steps = [
  ["Tu crées la course", "Le simulateur calcule le prix avec tes tarifs et tes options."],
  ["Tu la partages", "À un collègue précis ou à tout ton réseau. Il voit le trajet, pas ton fichier clients."],
  ["Il accepte et roule", "Le client suit la course. Tu restes informé à chaque étape."],
  ["L'argent est réparti", "Ta commission arrive sur ton compte, les factures sont prêtes."],
];

export default function Home() {
  return (
    <main className="mx-auto max-w-6xl px-5">
      <section className="grid items-center gap-10 pt-8 pb-16 md:grid-cols-[1.15fr_1fr] md:pt-16">
        <div>
          <p className="mb-4 inline-block rounded-full bg-brand-soft px-3 py-1 text-sm font-medium text-brand">
            Pour les chauffeurs VTC indépendants
          </p>
          <h1 className="text-4xl font-bold leading-[1.05] md:text-6xl">
            Une course que tu ne peux pas faire ne doit plus être perdue.
          </h1>
          <p className="mt-6 max-w-xl text-lg text-muted">
            Relais VTC réunit ton activité au même endroit et te permet de partager tes courses entre collègues,
            avec une commission pour toi.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/simulateur"
              className="inline-flex min-h-12 items-center rounded-xl bg-brand px-6 font-semibold text-brand-ink hover:opacity-90"
            >
              Essayer le simulateur de prix
            </Link>
            <a
              href="#comment"
              className="inline-flex min-h-12 items-center rounded-xl border border-line bg-raised px-6 font-semibold hover:bg-sunken"
            >
              Comment ça marche
            </a>
          </div>
        </div>

        <div className="rounded-3xl border border-hairline bg-raised p-6 shadow-[0_20px_60px_-30px_rgba(18,24,29,0.35)]">
          <div className="flex items-center justify-between text-sm text-muted">
            <span>Course partagée</span>
            <span className="rounded-full bg-accent-soft px-2.5 py-1 font-medium text-ink">Commission 15 %</span>
          </div>
          <p className="mt-4 font-display text-2xl font-bold">Gare de Nantes → Aéroport</p>
          <p className="text-muted">Exemple de répartition pour une course à 70 €</p>
          <dl className="mt-6 divide-y divide-hairline text-[15px]">
            {[
              ["Chauffeur qui roule", "54,95 €"],
              ["Toi, qui as partagé", "10,31 €"],
              ["Frais de plateforme (5 %)", "3,44 €"],
              ["Frais de carte bancaire", "1,30 €"],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between py-3">
                <dt className="text-muted">{k}</dt>
                <dd className="font-semibold tabular-nums">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        {pillars.map((p) => (
          <article key={p.title} className="rounded-2xl border border-hairline bg-raised p-6">
            <h2 className="text-xl font-bold">{p.title}</h2>
            <p className="mt-3 text-muted">{p.text}</p>
          </article>
        ))}
      </section>

      <section id="comment" className="mt-20">
        <h2 className="text-3xl font-bold">Comment ça marche</h2>
        <ol className="mt-8 grid gap-4 md:grid-cols-4">
          {steps.map(([title, text], i) => (
            <li key={title} className="rounded-2xl bg-sunken p-5">
              <span className="font-display text-sm font-bold text-brand">Étape {i + 1}</span>
              <h3 className="mt-2 text-lg font-bold">{title}</h3>
              <p className="mt-2 text-sm text-muted">{text}</p>
            </li>
          ))}
        </ol>
      </section>
    </main>
  );
}
