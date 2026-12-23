import Link from "next/link";
import { isDriverPilot } from "@/lib/pilot-config";
import { PassengerHome } from "@/components/passenger-home";
import { nantesEntry } from "@/lib/passenger-journey";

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
];

export default function Home() {
  const pilot = isDriverPilot(process.env);
  return (
    <main className="mx-auto max-w-6xl px-5">
      {pilot ? <PassengerHome /> : <section className="grid items-center gap-8 pb-12 pt-5 md:grid-cols-[1.05fr_1fr] md:gap-12 md:pb-20 md:pt-12" aria-labelledby="titre-passager">
        <div>
          <p className="mb-3 inline-flex items-center gap-2 rounded-full bg-brand-soft px-3 py-1 text-sm font-semibold text-brand">
            <span aria-hidden className="size-2 rounded-full bg-brand" /> Transferts sur réservation · Nantes
          </p>
          <h1 id="titre-passager" className="max-w-[13ch] text-[clamp(2.4rem,7vw,5rem)] font-bold leading-[0.98]">
            Votre chauffeur, à l’heure de votre départ.
          </h1>
          <p className="mt-4 max-w-md text-base leading-relaxed text-muted md:text-lg">
            Pour l’aéroport, la gare ou une autre adresse, choisissez un chauffeur et consultez le prix avant d’envoyer votre demande.
          </p>
          <div className="mt-6 hidden flex-wrap gap-2 text-sm text-muted md:flex">
            <span className="rounded-full border border-line px-3 py-1">Chauffeurs vérifiés</span>
            <span className="rounded-full border border-line px-3 py-1">Sans compte passager</span>
          </div>
        </div>

        <div className="relais-reveal relais-reveal-next rounded-[1.75rem] bg-[#123e3c] p-5 text-surface shadow-[0_22px_48px_-32px_rgba(18,24,29,0.8)] sm:p-7">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-brand-soft">Votre trajet</p>
              <h2 className="mt-1 text-2xl font-bold">Où allez-vous ?</h2>
            </div>
            <svg aria-hidden="true" viewBox="0 0 56 48" className="h-10 w-12 shrink-0 text-brand-soft" fill="none">
              <path d="M8 37h15c7 0 10-5 10-11s4-12 11-12h5" stroke="currentColor" strokeWidth="2" strokeDasharray="3 4" strokeLinecap="round" />
              <circle cx="8" cy="37" r="4" fill="currentColor" /><circle cx="49" cy="14" r="4" fill="currentColor" />
            </svg>
          </div>
          <div className="mt-5 grid gap-2.5">
            <Link href={nantesEntry("aeroport")} className="flex min-h-12 items-center justify-between gap-2 rounded-xl bg-brand-soft px-4 py-2.5 font-semibold text-ink transition-colors hover:bg-white motion-reduce:transition-none">
              Aéroport Nantes Atlantique <span aria-hidden>→</span>
            </Link>
            <Link href={nantesEntry("gare")} className="flex min-h-12 items-center justify-between gap-2 rounded-xl border border-white/30 px-4 py-2.5 font-semibold transition-colors hover:bg-white/10 motion-reduce:transition-none">
              Gare de Nantes <span aria-hidden>→</span>
            </Link>
            <Link href={nantesEntry("adresse")} className="flex min-h-12 items-center justify-between gap-2 rounded-xl border border-white/30 px-4 py-2.5 font-semibold transition-colors hover:bg-white/10 motion-reduce:transition-none">
              Autre adresse à Nantes <span aria-hidden>→</span>
            </Link>
          </div>
          <p className="mt-4 text-sm text-brand-soft">Le chauffeur confirme votre course après réception de la demande.</p>
        </div>
      </section>}

      <section id="chauffeurs" aria-labelledby="titre-chauffeur" className="mb-5 scroll-mt-6 rounded-[1.75rem] border border-line bg-raised p-5 sm:p-8">
        <p className="text-sm font-semibold text-brand">Pour les chauffeurs VTC</p>
        <h2 id="titre-chauffeur" className="mt-2 text-2xl font-bold sm:text-3xl">Garde la main sur tes courses.</h2>
        <p className="mt-2 max-w-xl text-muted">Gère tes demandes, ton agenda et tes factures. Si tu ne peux pas rouler, propose la course à un collègue.</p>
        <div className="mt-5 flex flex-wrap gap-2.5">
          {pilot && <Link href="/inscription" className="relais-action inline-flex min-h-12 items-center gap-2 rounded-xl bg-brand px-4 font-semibold text-brand-ink">Rejoindre le réseau <span aria-hidden="true">→</span></Link>}
          <Link href="/connexion" className={`inline-flex min-h-12 items-center rounded-xl border border-brand px-4 font-semibold ${pilot ? "text-brand" : "bg-brand text-brand-ink"}`}>Espace chauffeur</Link>
          <Link href="/simulateur" className="inline-flex min-h-12 items-center rounded-xl border border-line px-4 font-semibold">Simulateur de tarifs pro</Link>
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
