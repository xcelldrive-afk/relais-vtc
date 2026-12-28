import { LocalTravelAdvice, LocalDataSources, LocalPageNav } from "@/components/local-editorial";
import { CITY_TRAVEL_ADVICE, distinctFaqs, HUB_TRAVEL_ADVICE, localCitations } from "@/lib/local-editorial";
import { cityBySlug, departmentByCode, hubBySlug, hubPlace, hubsOfCity, regionOfDepartment, toParisLocal } from "@relais/shared";
import { BookingStart } from "@/components/booking-start";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { ContextualTransferLinks } from "@/components/contextual-transfer-links";
import { cityAirportLinks } from "@/lib/internal-links";
import { GuideLinks } from "@/components/guide-links";
import { Facts, FaqList, RelatedLinks } from "@/components/local-page";
import { RoadTimes } from "@/components/road-times";
import { HeroLinks, SceneHero } from "@/components/scene-hero";
import { Sources } from "@/components/sources";
import { TerritoryStatus } from "@/components/territory-status";
import { cityGuide } from "@/lib/city-guides";
import { cityProfile } from "@/lib/city-profiles";
import { cityGeo, cityPath, cityQuestions, nearCities } from "@/lib/city-view";
import { CityBrief, CityEvents } from "@/components/city-brief";
import { breadcrumbs, faqSchema, pageGraph, publicOrigin, webPage } from "@/lib/seo";
import { choiceGuides, guidesFor } from "@/lib/guides";
import { cityFacts, cityFaq, placeFacts } from "@/lib/local-content";
import { regionPath } from "@/lib/region-content";
import type { RoadTime } from "@/lib/road-times";
import { atPlace, departmentPath } from "@/lib/seo-paths";
import { cityCrumbs } from "@/lib/territory";
import { tripPath, tripsOf } from "@/lib/trips";

/** Ville ou lieu sans chauffeur réservable : on le dit, et la page reste utile. Une ville est proposée aux moteurs avec son contenu propre ; un lieu, non. */
export function CityWaiting({ slug, place, roads = [], orders = false }: { slug: string; /** Relais VTC confirme les courses au départ d'ici. */ orders?: boolean; place?: { name: string; slug: string }; roads?: RoadTime[] }) {
  const city = cityBySlug(slug)!, d = departmentByCode(city.department)!, guide = cityGuide(slug), nantes = slug === "nantes", region = regionOfDepartment(d.code), hub = place && hubBySlug(place.slug), today = toParisLocal(new Date()).slice(0, 10);
  const crumbs = [...cityCrumbs(d, city), ...(place ? [{ name: place.name, path: `/chauffeurs/${slug}/${place.slug}` }] : [])], origin = publicOrigin();
  const cityAdvice = CITY_TRAVEL_ADVICE[slug];
  const advice = place ? HUB_TRAVEL_ADVICE[place.slug] : cityAdvice ? { title: `Votre trajet ${atPlace(city.name)}`, text: cityAdvice } : undefined;
  const faq = place ? guide?.faq ?? cityFaq(city.name) : distinctFaqs(guide?.faq ?? [], cityQuestions(slug, 0, today, orders));
  const area = { "@type": "AdministrativeArea", name: d.name, ...(region ? { containedInPlace: { "@type": "AdministrativeArea", name: region.name } } : {}) }, geo = cityGeo(slug);
  const jsonLd = place ? null : pageGraph(origin, webPage(origin, { path: cityPath(slug), name: `Arriver ${atPlace(city.name)}`, about: { "@type": "City", name: city.name, geo: { "@type": "GeoCoordinates", latitude: geo.lat, longitude: geo.lon }, containedInPlace: area }, description: advice?.text, checked: guide?.checked, cites: [...(guide?.sources.map((x) => x.url) ?? []), ...localCitations()] }), breadcrumbs(origin, crumbs), faqSchema(faq));
  return (
    <main className="epure">
      {jsonLd && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />}
      <Breadcrumbs items={crumbs} />
      <SceneHero compact title={place ? `VTC ${place.name}` : `Arriver ${atPlace(city.name)}`} lead={guide?.lead ?? (place ? null : cityProfile(slug)?.arrive) ?? (orders ? "Réservez votre trajet : la course est confirmée aussitôt, au prix affiché." : "Les réservations ouvrent bientôt. Aucun chauffeur n’est affiché pour le moment.")}>
        <TerritoryStatus drivers={0} orders={orders} />
        {orders && <BookingStart from={hub ? hubPlace(hub) : null} />}
        <HeroLinks label={orders ? "Pour en savoir plus" : "En attendant"} links={[
          { icon: "search", label: "Voir les villes ouvertes", detail: "L’annuaire des chauffeurs", href: "/chauffeurs" },
          { icon: "route", label: "Comment se passe une course", detail: "De la demande à l’arrivée", href: "/guides/reserver-un-vtc" },
        ]} />
      </SceneHero>
      <LocalPageNav items={[{id:"en-bref",label:"Gares et aéroports",show:!place},{id:"conseil-local",label:"Conseils",show:!!advice},{id:"route",label:"Temps de route",show:roads.length > 0},{id:"questions",label:"Questions"}]} />
      <div className="mx-auto grid w-full max-w-4xl gap-12 px-5 pb-14 sm:gap-16">
        {!place && <CityBrief slug={slug} />}
        <Facts title={place ? "À savoir sur ce lieu" : `Se repérer ${atPlace(city.name)}`} facts={place ? placeFacts(place.slug) : guide?.facts ?? cityFacts(slug)} />
        {advice && <LocalTravelAdvice advice={advice} links={[{href:departmentPath(d.slug),label:`Explorer ${d.name}`},...(orders ? [{href:"/reserver",label:"Préparer une réservation"}] : [{href:"/chauffeurs",label:"Voir les villes ouvertes"}]),{href:"#questions",label:"Questions locales"}]} />}
        <RoadTimes rows={roads} />
        {!place && <CityEvents slug={slug} today={today} />}
        <FaqList faq={faq} />
        <ContextualTransferLinks links={cityAirportLinks(slug)} />
        <GuideLinks guides={place ? guidesFor("ville") : choiceGuides(3)} title={place ? undefined : "Taxi, Uber ou chauffeur privé ?"} />
        <RelatedLinks links={[
          ...hubsOfCity(slug).filter((h) => nantes && h.slug !== place?.slug).map((h) => ({ href: `/chauffeurs/${slug}/${h.slug}`, label: h.name })),
          ...(place ? [] : nearCities(slug).map((c) => ({ href: cityPath(c.slug), label: `Arriver ${atPlace(c.name)}` }))),
          ...tripsOf(slug).map((t) => ({ href: tripPath(t.slug), label: t.title })),
          { href: departmentPath(d.slug), label: `Arriver ${d.inName} : gares et aéroports` },
          ...(region ? [{ href: regionPath(region.slug), label: `${region.name} : toutes les arrivées` }] : []),
        ]} />
        {guide && <Sources sources={guide.sources} checked={guide.checked} />}
        {!place && <LocalDataSources />}
      </div>
    </main>
  );
}
