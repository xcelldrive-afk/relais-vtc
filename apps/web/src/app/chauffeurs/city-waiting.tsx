import { cityBySlug, departmentByCode, hubBySlug, hubPlace, hubsOfCity, regionOfDepartment } from "@relais/shared";
import { BookingStart } from "@/components/booking-start";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { GuideLinks } from "@/components/guide-links";
import { Facts, FaqList, RelatedLinks } from "@/components/local-page";
import { RoadTimes } from "@/components/road-times";
import { HeroLinks, SceneHero } from "@/components/scene-hero";
import { Sources } from "@/components/sources";
import { TerritoryStatus } from "@/components/territory-status";
import { FILM_NANTES } from "@/film/plans";
import { cityGuide } from "@/lib/city-guides";
import { guidesFor } from "@/lib/guides";
import { cityFacts, cityFaq, placeFacts } from "@/lib/local-content";
import { regionPath } from "@/lib/region-content";
import type { RoadTime } from "@/lib/road-times";
import { departmentPath } from "@/lib/seo-paths";
import { cityCrumbs } from "@/lib/territory";
import { tripPath, tripsOf } from "@/lib/trips";

/** Ville ou lieu sans chauffeur réservable : on le dit, et la page reste utile. Jamais proposée aux moteurs dans cet état. */
export function CityWaiting({ slug, place, roads = [], orders = false }: { slug: string; /** Relais VTC confirme les courses au départ d'ici. */ orders?: boolean; place?: { name: string; slug: string }; roads?: RoadTime[] }) {
  const city = cityBySlug(slug)!, d = departmentByCode(city.department)!, guide = cityGuide(slug), nantes = slug === "nantes", region = regionOfDepartment(d.code), hub = place && hubBySlug(place.slug);
  return (
    <main className="epure">
      <Breadcrumbs items={[...cityCrumbs(d, city), ...(place ? [{ name: place.name, path: `/chauffeurs/${slug}/${place.slug}` }] : [])]} />
      <SceneHero compact cinematic={nantes} film={nantes ? FILM_NANTES : undefined} title={place ? `VTC ${place.name}` : `Arriver à ${city.name}`} lead={guide?.lead ?? (orders ? "Réservez votre trajet : la course est confirmée aussitôt, au prix affiché." : "Les réservations ouvrent bientôt. Aucun chauffeur n’est affiché pour le moment.")}>
        <TerritoryStatus drivers={0} orders={orders} />
        {orders && <BookingStart from={hub ? hubPlace(hub) : null} />}
        <HeroLinks label={orders ? "Pour en savoir plus" : "En attendant"} links={[
          { icon: "search", label: "Voir les villes ouvertes", detail: "L’annuaire des chauffeurs", href: "/chauffeurs" },
          { icon: "route", label: "Comment se passe une course", detail: "De la demande à l’arrivée", href: "/guides/reserver-un-vtc" },
        ]} />
      </SceneHero>
      <div className={`mx-auto grid w-full max-w-4xl gap-12 px-5 pb-14 sm:gap-16 ${nantes ? "pt-12 sm:pt-16" : ""}`}>
        <Facts title={place ? "À savoir sur ce lieu" : `Se repérer à ${city.name}`} facts={place ? placeFacts(place.slug) : guide?.facts ?? cityFacts(slug)} />
        <RoadTimes rows={roads} />
        <FaqList faq={guide?.faq ?? cityFaq(city.name)} />
        <GuideLinks guides={guidesFor("ville")} />
        <RelatedLinks links={[
          ...hubsOfCity(slug).filter((h) => nantes && h.slug !== place?.slug).map((h) => ({ href: `/chauffeurs/${slug}/${h.slug}`, label: h.name })),
          ...tripsOf(slug).map((t) => ({ href: tripPath(t.slug), label: t.title })),
          { href: departmentPath(d.slug), label: `Arriver ${d.inName} : gares et aéroports` },
          ...(region ? [{ href: regionPath(region.slug), label: `${region.name} : toutes les arrivées` }] : []),
        ]} />
        {guide && <Sources sources={guide.sources} checked={guide.checked} />}
      </div>
    </main>
  );
}
