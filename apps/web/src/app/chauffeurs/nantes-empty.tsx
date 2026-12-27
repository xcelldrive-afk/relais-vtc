import { Facts, FaqList } from "@/components/local-page";
import { SceneHero } from "@/components/scene-hero";
import { FILM_NANTES } from "@/film/plans";
import { cityFacts, cityFaq, placeFacts } from "@/lib/local-content";

/** Nantes sans chauffeur réservable : on le dit, et la page reste utile. Jamais proposée à Google dans cet état. */
export function NantesEmpty({ place, slug }: { place?: string; slug?: string }) {
  return (
    <main>
      <SceneHero film={FILM_NANTES} title={place ? `VTC ${place}` : "Réserver un VTC à Nantes"} lead="Les réservations ouvrent bientôt. Aucun chauffeur n’est affiché pour le moment."
        card="En attendant" links={[
          { icon: "search", label: "Voir les autres villes", detail: "L’annuaire des chauffeurs", href: "/chauffeurs" },
          { icon: "route", label: "Comment se passe une course", detail: "De la demande à l’arrivée", href: "/#film" },
        ]} />
      <div className="mx-auto grid w-full max-w-4xl gap-12 px-5 pb-14 pt-12 sm:gap-16 sm:pt-16">
        <Facts title="Bien préparer votre trajet à Nantes" facts={slug ? placeFacts(slug) : cityFacts("nantes")} />
        <FaqList faq={cityFaq("Nantes")} />
      </div>
    </main>
  );
}
