import Link from "next/link";
import { bookingPortalHub, BOOKING_PORTAL_URL } from "@/lib/booking-portal";
import { nantesEntry } from "@/lib/passenger-journey";
import { isDriverPilot } from "@/lib/pilot-config";
import { Chevron, Icon, type IconName } from "./icons";

const steps = [
  ["01", "Préparez votre trajet", "Indiquez les adresses, la date et les options dont vous avez besoin."],
  ["02", "Choisissez votre chauffeur", "Consultez le prix proposé avant d’envoyer votre demande."],
  ["03", "Voyagez en confiance", "Le chauffeur confirme le trajet. Retrouvez ensuite les informations de votre réservation."],
] as const;

export function PassengerHome({ fullApp = true }: { fullApp?: boolean }) {
  const destinations: { icon: IconName; label: string; detail: string; href: string }[] = [
    { icon: "plane", label: "Aéroport Nantes Atlantique", detail: "Départ ou arrivée · NTE", href: fullApp ? bookingPortalHub("aeroport") : nantesEntry("aeroport") },
    { icon: "train", label: "Gare de Nantes", detail: "Départ ou arrivée · SNCF", href: fullApp ? bookingPortalHub("gare") : nantesEntry("gare") },
    { icon: "pin", label: "Une autre adresse", detail: "Votre trajet sur mesure", href: fullApp ? BOOKING_PORTAL_URL : nantesEntry("adresse") },
  ];
  return (
    <>
      <section aria-labelledby="titre-passager" className="relative isolate mt-2 grid overflow-hidden rounded-[1.65rem] bg-deep p-6 text-surface sm:p-10 lg:min-h-[37rem] lg:grid-cols-[minmax(0,1.08fr)_minmax(0,.92fr)] lg:items-center lg:gap-16 lg:p-14">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
          <div className="relais-marketing-glow absolute -right-36 -top-32 size-[35rem] rounded-full bg-[#1f7771]/55 blur-[90px]" />
          <svg viewBox="0 0 1100 580" preserveAspectRatio="xMidYMax slice" fill="none" className="absolute inset-0 size-full opacity-80">
            <path d="M-70 505H325c132 0 140-202 278-202h180c97 0 102-141 235-141h150" stroke="#1f7771" strokeWidth="48" strokeLinecap="round" opacity=".58"/>
            <path className="relais-route-draw" pathLength="1" d="M-70 505H325c132 0 140-202 278-202h180c97 0 102-141 235-141h150" stroke="#c0ebd2" strokeWidth="2.5" strokeLinecap="round"/>
            <g className="relais-marketing-stop"><circle cx="325" cy="505" r="13" fill="#123e3c" stroke="#c0ebd2" strokeWidth="2"/><circle cx="325" cy="505" r="5" fill="#c0ebd2"/></g>
            <circle cx="783" cy="303" r="7" fill="#c0ebd2"/>
          </svg>
        </div>
        <div className="relais-marketing-enter relative pb-8 lg:pb-20">
          <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-medium text-mist"><span aria-hidden className="size-2 rounded-full bg-mint"/> Transferts sur réservation</p>
          <h1 id="titre-passager" className="max-w-[12ch] text-[clamp(2.7rem,6.6vw,5.25rem)] leading-[.99]">Votre chauffeur. <span className="text-mint">Votre trajet.</span></h1>
          <p className="mt-5 max-w-lg text-base leading-relaxed text-mist sm:text-lg">Réservez un VTC à Nantes ou vers une autre destination. Choisissez votre chauffeur, voyez le prix avant votre demande, retrouvez-le à chaque trajet.</p>
          <div className="mt-6 flex flex-wrap gap-2.5 text-xs font-semibold text-mist"><span className="rounded-full border border-white/25 px-3 py-2">Chauffeurs vérifiés</span><span className="rounded-full border border-white/25 px-3 py-2">Prix affiché avant demande</span></div>
        </div>
        <div className="relais-marketing-enter relais-marketing-delay relative rounded-[1.4rem] border border-white/20 bg-raised p-3 text-ink shadow-[0_26px_75px_-32px_rgba(0,0,0,.65)] sm:p-5">
          <div className="flex items-start justify-between gap-3 px-3 pb-3 pt-2">
            <div><p className="text-xs font-semibold uppercase tracking-[.13em] text-brand">Votre réservation</p><h2 className="mt-2 text-3xl">Où allez-vous ?</h2></div>
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-soft text-brand"><Icon name="pin" className="size-5"/></span>
          </div>
          <ul className="divide-y divide-hairline">
            {destinations.map((d) => (
              <li key={d.href}><Link href={d.href} className="relais-action group flex min-h-16 items-center gap-3 rounded-xl px-3 py-3 hover:bg-brand-soft sm:gap-4">
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-sunken text-brand"><Icon name={d.icon} className="size-5"/></span>
                <span className="min-w-0 flex-1"><span className="block font-semibold">{d.label}</span><span className="block text-sm text-muted">{d.detail}</span></span><Chevron />
              </Link></li>
            ))}
          </ul>
          <Link href={fullApp ? BOOKING_PORTAL_URL : nantesEntry("adresse")} className="relais-action mt-4 flex min-h-12 items-center justify-center rounded-xl bg-brand px-4 font-semibold text-brand-ink">Préparer mon trajet</Link>
          <p className="px-3 pb-1 pt-3 text-xs leading-relaxed text-muted">Votre demande doit être confirmée par le chauffeur. {isDriverPilot(process.env) ? "Aucun paiement réel pendant le pilote." : "Aucun paiement n’est demandé à cette étape."}</p>
        </div>
      </section>
      <section aria-labelledby="comment-reserver" className="py-14 lg:py-20">
        <p className="text-sm font-semibold text-brand">En trois étapes</p>
        <h2 id="comment-reserver" className="mt-2 text-3xl sm:text-4xl">Comment réserver votre VTC ?</h2>
        <div className="mt-7 grid gap-3 sm:grid-cols-3">
          {steps.map(([number, title, copy]) => <article key={number} className="relais-marketing-card rounded-3xl border border-line bg-raised p-5 sm:p-6">
            <span className="font-display text-sm font-semibold text-brand">{number}</span><h3 className="mt-6 text-xl">{title}</h3><p className="mt-2 text-sm leading-relaxed text-muted">{copy}</p>
          </article>)}
        </div>
        <Link href="/chauffeurs" className="mt-5 inline-flex min-h-11 items-center gap-2 font-semibold text-brand underline-offset-4 hover:underline">Voir toutes les villes et les chauffeurs <Chevron /></Link>
      </section>
      {fullApp && <section aria-labelledby="deja-client" className="grid gap-6 rounded-[1.5rem] bg-brand-soft p-6 md:grid-cols-[minmax(0,1fr)_auto] md:items-center sm:p-8 lg:p-10">
        <div><p className="text-xs font-semibold uppercase tracking-wider text-brand">Espace passager</p><h2 id="deja-client" className="mt-2 text-3xl">Votre chauffeur habituel, toujours à portée de main.</h2><p className="mt-3 max-w-xl text-muted">Retrouvez vos demandes, vos réservations et le chauffeur qui vous accompagne déjà.</p></div>
        <div className="flex flex-col gap-2"><Link href="/passager" className="relais-action inline-flex min-h-12 items-center justify-center rounded-xl bg-brand px-5 font-semibold text-brand-ink">Mon espace client</Link><Link href="/passager/courses" className="inline-flex min-h-11 items-center justify-center rounded-xl px-4 font-semibold text-brand hover:underline">Mes réservations</Link></div>
      </section>}
    </>
  );
}
