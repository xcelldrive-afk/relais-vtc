import Link from "next/link";
import { bookingPortalHub, BOOKING_PORTAL_URL } from "@/lib/booking-portal";
import { HOME_ANSWER, HOME_FAQ, HOME_FILM, HOME_RULES } from "@/lib/home-content";
import { isDriverPilot } from "@/lib/pilot-config";
import { FILM_ACCUEIL } from "@/film/plans";
import { Facts, FaqList } from "./local-page";
import { RideFilm } from "./ride-film";
import { SceneHero, type HeroLink } from "./scene-hero";
import { btn, group, Row } from "./ui";

const destinations: HeroLink[] = [
  { icon: "plane", label: "Aéroport Nantes Atlantique", detail: "Aller ou retour", href: bookingPortalHub("aeroport") },
  { icon: "train", label: "Gare de Nantes", detail: "Départ ou arrivée", href: bookingPortalHub("gare") },
  { icon: "pin", label: "Une autre adresse", detail: "Le trajet de votre choix", href: BOOKING_PORTAL_URL },
];

/** Accueil du site, entièrement côté client : où aller, comment ça se passe, les règles, les réponses. */
export function PassengerHome({ full = true }: { full?: boolean }) {
  return (
    <main>
      <SceneHero film={FILM_ACCUEIL} title={"Votre VTC,\nau prix affiché."} lead="Choisissez un chauffeur vérifié à Nantes. Vous connaissez le prix avant d’envoyer votre demande."
        card="Où allez-vous ?" links={destinations}
        note={`Votre demande doit être confirmée par le chauffeur. ${isDriverPilot(process.env) ? "Aucun paiement réel pendant le pilote." : "Aucun paiement n’est demandé à cette étape."}`} />
      <div className="mx-auto grid max-w-6xl gap-20 px-5 pt-14 sm:gap-28 sm:pt-20">
        <section aria-labelledby="reponse" className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] lg:gap-12">
          <h2 id="reponse" className="text-3xl leading-tight sm:text-4xl">Qu’est-ce que Relais VTC ?</h2>
          <div className="grid justify-items-start gap-5">
            <p className="max-w-prose text-lg leading-relaxed">{HOME_ANSWER}</p>
            <Link href="/chauffeurs/nantes" className={btn.secondary}>Voir les VTC à Nantes</Link>
          </div>
        </section>
        <section aria-labelledby="film">
          <h2 id="film" className="mb-8 text-3xl sm:text-4xl">Votre course, du premier clic à l’arrivée</h2>
          <RideFilm steps={HOME_FILM} />
        </section>
        <Facts title="Ce que vous savez avant de partir" facts={HOME_RULES} />
        {full && <section aria-labelledby="deja-client" className="grid gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] md:gap-12">
          <div>
            <h2 id="deja-client" className="text-2xl sm:text-3xl">Déjà client ?</h2>
            <p className="mt-2 text-muted">Connectez-vous pour retrouver votre historique et votre chauffeur rattaché.</p>
          </div>
          <div className={group}>
            <Row href="/passager" detail="Lui demander un trajet, ou passer par son réseau">Mon chauffeur habituel</Row>
            <Row href="/passager/courses" detail="L’état de vos demandes et vos trajets passés">Mes réservations</Row>
            <Row href="/vtc-entreprise" detail="Prix validé avant chaque course, relevé mensuel">Réserver pour votre société</Row>
            <Row href="/chauffeurs" detail="L’annuaire des chauffeurs, ville par ville">Les autres villes</Row>
          </div>
        </section>}
        <FaqList faq={HOME_FAQ} />
      </div>
    </main>
  );
}
