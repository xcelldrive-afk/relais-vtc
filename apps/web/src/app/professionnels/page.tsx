import type { Metadata } from "next";
import Link from "next/link";
import { Chevron } from "@/components/icons";
import { StepLine } from "@/components/step-line";
import { btn } from "@/components/ui";
import { hasFullApp } from "@/lib/pilot-config";
import { publicPage } from "@/lib/seo";
export const metadata: Metadata = publicPage({title: "Espace chauffeur VTC : gérez votre activité et votre réseau", description: "Relais VTC pour chauffeurs indépendants : gérez vos courses, clients, tarifs, agenda et partagez vos trajets avec votre réseau.", path: "/professionnels"});
const pillars = [
  {
    title: "Ton espace, à ton nom",
    text: "Ta page de réservation, tes clients, ton agenda synchronisé avec Google Agenda, ton véhicule, tes tarifs et le prix de tes options.",
  },
  {
    title: "Partage tes courses",
    text: "Tu ne peux pas assurer une course ? Partage-la à un collègue de confiance et choisis, pour chaque course, une commission de 5 à 20 % ou aucune.",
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
  ["Tu retrouves les montants", "Consulte la répartition prévue et les documents de la course."],
] as const;


export default function ProfessionalsPage() {
  const pilot = hasFullApp(process.env);
  return (
    <main className="mx-auto max-w-6xl px-5">
      <section className="relative isolate overflow-hidden rounded-[1.5rem] bg-deep p-7 text-surface sm:p-12 lg:p-16">
        <div className="relais-marketing-enter relative max-w-3xl">
          <p className="mb-4 text-sm font-semibold uppercase tracking-widest text-mint">Relais VTC · Espace professionnel</p>
          <h1 className="text-[clamp(2.6rem,6vw,4.8rem)] leading-[1.04]">Ton activité. Ton réseau. <span className="text-mint">Tes règles.</span></h1>
          <p className="mt-5 max-w-xl text-lg text-mist">Un espace dédié aux chauffeurs indépendants pour organiser leurs courses et garder la relation avec leurs clients.</p>
          <div className="mt-7 flex flex-wrap gap-3">{pilot && <Link href="/inscription" className="relais-action inline-flex min-h-12 items-center rounded-xl bg-mint px-5 font-semibold text-deep">Créer mon compte chauffeur</Link>}<Link href="/connexion" className="inline-flex min-h-12 items-center rounded-xl border border-white/35 px-5 font-semibold text-surface hover:bg-white/10">Me connecter</Link></div>
        </div>
      </section>
      <section id="chauffeurs" aria-labelledby="titre-chauffeur" className="grid scroll-mt-6 gap-10 border-t border-line py-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] lg:gap-12 lg:py-20">
        <div>
          <h2 id="titre-chauffeur" className="text-3xl leading-tight sm:text-4xl">Chauffeur VTC : garde la main sur tes courses.</h2>
          <p className="mt-4 max-w-xl text-muted">Gère tes demandes, ton agenda et tes factures. Si tu ne peux pas rouler, propose la course à un collègue.</p>
          <div className="mt-6 flex flex-wrap gap-2">
            {pilot && <Link href="/inscription" className={btn.primary}>Rejoindre le réseau</Link>}
            <Link href="/connexion" className={pilot ? btn.secondary : btn.primary}>Espace chauffeur</Link>
          </div>
          <Link href="/simulateur" className={btn.quiet + " mt-3"}>Simulateur de tarifs pro<Chevron /></Link>
        </div>
        <dl className="divide-y divide-line border-y border-line">
          {pillars.map((p) => (
            <div key={p.title} className="grid gap-1.5 py-6 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] sm:gap-6">
              <dt className="font-display text-lg font-medium leading-snug">{p.title}</dt>
              <dd className="text-muted">{p.text}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section id="comment" aria-labelledby="titre-comment" className="border-t border-line py-14 lg:py-20">
        <h2 id="titre-comment" className="text-3xl sm:text-4xl">Une course, deux chauffeurs</h2>
        <div className="mt-10"><StepLine steps={steps} /></div>
      </section>


      <section aria-labelledby="pro-entreprise" className="border-t border-line py-12"><h2 id="pro-entreprise" className="text-2xl">Vous représentez une entreprise ?</h2><p className="mt-2 text-muted">Retrouvez l’espace dédié aux déplacements professionnels.</p><Link href="/vtc-entreprise" className={btn.secondary+" mt-4"}>Espace entreprise</Link></section>
    </main>
  );
}
