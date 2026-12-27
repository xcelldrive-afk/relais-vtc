import Link from "next/link";
import { bookingPortalHub, BOOKING_PORTAL_URL } from "@/lib/booking-portal";
import { isDriverPilot } from "@/lib/pilot-config";
import { Chevron, Icon, type IconName } from "./icons";
import { group, Row } from "./ui";

const destinations: { icon: IconName; label: string; detail: string; href: string }[] = [
  { icon: "plane", label: "Aéroport Nantes Atlantique", detail: "Aller ou retour", href: bookingPortalHub("aeroport") },
  { icon: "train", label: "Gare de Nantes", detail: "Départ ou arrivée", href: bookingPortalHub("gare") },
  { icon: "pin", label: "Une autre adresse", detail: "Le trajet de votre choix", href: BOOKING_PORTAL_URL },
];

/** Accueil public : une question, trois réponses. Le ruban de relais traverse le panneau, sans simuler de carte ni de position. */
export function PassengerHome() {
  return (
    <>
      <section aria-labelledby="titre-passager" className="relative isolate mt-2 grid gap-10 overflow-hidden rounded-3xl bg-deep p-6 text-surface sm:p-10 lg:min-h-[34rem] lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-center lg:gap-16 lg:p-16">
        <svg aria-hidden="true" viewBox="0 0 1100 560" preserveAspectRatio="xMinYMax slice" fill="none" className="absolute inset-0 -z-10 size-full">
          <path d="M-60 505H470c150 0 150-330 300-330h400" stroke="#0e6b66" strokeWidth="64" strokeLinecap="round" opacity=".45" />
          <path className="relais-route-draw" pathLength="1" d="M-60 505H470c150 0 150-330 300-330h400" stroke="#c0ebd2" strokeWidth="3" strokeLinecap="round" opacity=".7" />
          <circle cx="300" cy="505" r="9" fill="#c0ebd2" />
        </svg>
        <div className="pb-2 lg:pb-32">
          <h1 id="titre-passager" className="max-w-[11ch] text-[clamp(2.75rem,7vw,5rem)] leading-[1]">Votre chauffeur, votre trajet.</h1>
          <p className="mt-5 max-w-md text-lg leading-relaxed text-mist">Un chauffeur VTC vérifié à Nantes, et le prix affiché avant d’envoyer votre demande.</p>
        </div>
        <div className="rounded-2xl bg-raised p-2 text-ink">
          <h2 className="px-4 pb-3 pt-4 text-2xl">Où allez-vous ?</h2>
          <ul className="divide-y divide-hairline">
            {destinations.map((d) => (
              <li key={d.href}>
                <Link href={d.href} className="relais-action flex min-h-18 items-center gap-4 rounded-xl px-4 py-3 hover:bg-brand-soft">
                  <Icon name={d.icon} className="size-6 text-brand" />
                  <span className="min-w-0 flex-1"><span className="block font-medium">{d.label}</span><span className="block text-sm text-muted">{d.detail}</span></span>
                  <Chevron />
                </Link>
              </li>
            ))}
          </ul>
          <p className="px-4 pb-4 pt-3 text-sm text-muted">Votre demande doit être confirmée par le chauffeur. {isDriverPilot(process.env) ? "Aucun paiement réel pendant le pilote." : "Aucun paiement n’est demandé à cette étape."}</p>
        </div>
      </section>
      <section aria-labelledby="deja-client" className="grid gap-5 py-14 md:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] md:gap-12 lg:py-20">
        <div>
          <h2 id="deja-client" className="text-2xl sm:text-3xl">Déjà client ?</h2>
          <p className="mt-2 text-muted">Connectez-vous pour retrouver votre historique et votre chauffeur rattaché.</p>
        </div>
        <div className={group}>
          <Row href="/passager" detail="Lui demander un trajet, ou passer par son réseau">Mon chauffeur habituel</Row>
          <Row href="/passager/courses" detail="L’état de vos demandes et vos trajets passés">Mes réservations</Row>
          <Row href="/chauffeurs" detail="L’annuaire des chauffeurs, ville par ville">Les autres villes</Row>
        </div>
      </section>
    </>
  );
}
