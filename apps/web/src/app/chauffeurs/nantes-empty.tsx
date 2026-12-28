import { departmentByCode, hubsOfCity } from "@relais/shared";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { Facts, FaqList, RelatedLinks } from "@/components/local-page";
import { HeroLinks, SceneHero } from "@/components/scene-hero";
import { FILM_NANTES } from "@/film/plans";
import { departmentPath } from "@/lib/seo-paths";
import { cityCrumbs } from "@/lib/territory";
import { cityFacts, cityFaq, placeFacts } from "@/lib/local-content";

/** Nantes sans chauffeur réservable : on le dit, et la page reste utile. Jamais proposée à Google dans cet état. */
export function NantesEmpty({ place, slug }: { place?: string; slug?: string }) {
  return (
    <main className="epure">
      <Breadcrumbs items={[...cityCrumbs(departmentByCode("44"), { name: "Nantes", slug: "nantes" }), ...(place && slug ? [{ name: place, path: `/chauffeurs/nantes/${slug}` }] : [])]} />
      <SceneHero compact film={FILM_NANTES} title={place ? `VTC ${place}` : "Réserver un VTC à Nantes"} lead="Les réservations ouvrent bientôt. Aucun chauffeur n’est affiché pour le moment."
        ><HeroLinks label="En attendant" links={[
          { icon: "search", label: "Voir les autres villes", detail: "L’annuaire des chauffeurs", href: "/chauffeurs" },
          { icon: "route", label: "Comment se passe une course", detail: "De la demande à l’arrivée", href: "/#film" },
        ]} /></SceneHero>
      <div className="mx-auto grid w-full max-w-4xl gap-12 px-5 pb-14 pt-12 sm:gap-16 sm:pt-16">
        <Facts title="Bien préparer votre trajet à Nantes" facts={slug ? placeFacts(slug) : cityFacts("nantes")} />
        <FaqList faq={cityFaq("Nantes")} />
        <RelatedLinks links={[...hubsOfCity("nantes").filter((h) => h.slug !== slug).map((h) => ({ href: `/chauffeurs/nantes/${h.slug}`, label: h.name })), { href: departmentPath("loire-atlantique"), label: "Arriver en Loire-Atlantique : gares et aéroports" }]} />
      </div>
    </main>
  );
}
