import { LocalTravelAdvice, LocalDataSources, LocalPageNav } from "@/components/local-editorial";
import { CITY_TRAVEL_ADVICE, distinctFaqs, localCitations, localDescription, localSearchSummary } from "@/lib/local-editorial";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { BookingStart } from "@/components/booking-start";
import { ContextualTransferLinks } from "@/components/contextual-transfer-links";
import { cityAirportLinks } from "@/lib/internal-links";
import { GuideLinks } from "@/components/guide-links";
import { RoadTimes } from "@/components/road-times";
import { Sources } from "@/components/sources";
import { DestinationTable, DriverList, Facts, FaqList, PriceTable, RelatedLinks } from "@/components/local-page";
import { HeroLinks, SceneHero } from "@/components/scene-hero";
import { cityBySlug, departmentByCode, hubsOfCity, regionOfDepartment, toParisLocal } from "@relais/shared";
import { ordersOpenIn } from "@/lib/orders/orders";
import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { CITY_ALIASES, cityGuide } from "@/lib/city-guides";
import { cityProfile } from "@/lib/city-profiles";
import { cityGeo, cityPath, cityQuestions, hasCityPage, nearCities } from "@/lib/city-view";
import { CityBrief, CityEvents } from "@/components/city-brief";
import { getCity } from "@/lib/directory";
import { guidesFor } from "@/lib/guides";
import { hasFullApp } from "@/lib/pilot-config";
import { roadTimes } from "@/lib/road-times";
import { tripPath, tripsOf } from "@/lib/trips";
import { cityFacts, cityFaq, isApproved, townsAround } from "@/lib/local-content";
import { regionPath } from "@/lib/region-content";
import { getDestinationPrices, getLocalPrices, priceAnswer, priceShort } from "@/lib/local-prices";
import { breadcrumbs, departmentPath, driverService, faqSchema, pageGraph, publicOrigin, publicPage, webPage } from "@/lib/seo";
import { atPlace, fitTitle } from "@/lib/seo-paths";
import { cityCrumbs } from "@/lib/territory";
import { publicFacts } from "@/lib/drivers/showcase";
import { photoUrl } from "@/lib/vehicles/photos";
import { CityWaiting } from "../city-waiting";

// Lu à chaque demande : l'annuaire suit les validations et les retraits sans attendre.
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ ville: string }> }): Promise<Metadata> {
  const city = await getCity((await params).ville);
  if (!city) {
    const slug = (await params).ville, known = hasCityPage(slug) ? cityBySlug(slug) : null, profile = cityProfile(slug);
    // Sans chauffeur : la page aide à arriver, elle dit que personne n'y est encore réservable.
    return known && profile ? publicPage({ exact: true, approved: isApproved(`/chauffeurs/${slug}`), path: `/chauffeurs/${slug}`, title: fitTitle(`Arriver ${atPlace(known.name)} : gare, aéroport, taxi ou VTC`, `${known.name} : gare, aéroport, taxi ou VTC`), description: localDescription(`Arriver ${atPlace(known.name)}`, localSearchSummary("city", slug, CITY_TRAVEL_ADVICE[slug] ?? profile.arrive), await ordersOpenIn(known.department)) }) : { title: "Ville introuvable", robots: { index: false } };
  }
  return publicPage({
    exact: true, title: fitTitle(`VTC ${city.name} : chauffeur privé, prix affiché`, `VTC ${city.name} : chauffeur privé et prix`),
    description: localDescription(`VTC ${city.name}`, localSearchSummary("city", city.slug, CITY_TRAVEL_ADVICE[city.slug] ?? cityGuide(city.slug)?.lead ?? "Comparez le prix des chauffeurs pour votre trajet, gare, aéroport ou autre adresse."), true),
    path: `/chauffeurs/${city.slug}`,
    approved: isApproved(`/chauffeurs/${city.slug}`),
  });
}

export default async function CityPage({ params }: { params: Promise<{ ville: string }> }) {
  const city = await getCity((await params).ville);
  if (!city) {
    const slug = (await params).ville, guide = cityGuide(slug);
    if (CITY_ALIASES[slug]) permanentRedirect(`/chauffeurs/${CITY_ALIASES[slug]}`);
    if (hasCityPage(slug)) return <CityWaiting slug={slug} roads={await roadTimes(guide?.roads ?? [])} orders={await ordersOpenIn(cityBySlug(slug)!.department)} />;
    notFound();
  }
  const guide = cityGuide(city.slug);
  const [photos, prices, facts, destinations, roads] = await Promise.all([
    Promise.all(city.drivers.map((d) => photoUrl(d.photoKey).catch(() => null))),
    getLocalPrices(city.slug, city.drivers).catch(() => null),
    publicFacts(),
    getDestinationPrices(city.slug, city.drivers).catch(() => null),
    roadTimes(guide?.roads ?? []),
  ]);
  const origin = publicOrigin(), path = cityPath(city.slug), hubs = hubsOfCity(city.slug), towns = townsAround(city.slug), reperes = guide?.facts ?? cityFacts(city.slug);
  const today = toParisLocal(new Date()).slice(0, 10), common = cityFaq(city.name, prices ? priceAnswer(prices) : "");
  const local = hasCityPage(city.slug) ? cityQuestions(city.slug, city.drivers.length, today) : [];
  const faq = distinctFaqs(guide?.faq ?? [], common, local);
  const department = departmentByCode(cityBySlug(city.slug)?.department ?? city.drivers.find((d) => d.department)?.department);
  const parent = department && department.code !== "75" ? { name: `VTC ${department.name}`, path: departmentPath(department.slug) } : null;
  const crumbs = cityCrumbs(department, city);
  const advice = CITY_TRAVEL_ADVICE[city.slug], geo = hasCityPage(city.slug) ? cityGeo(city.slug) : null;
  const region = department && regionOfDepartment(department.code);
  const jsonLd = pageGraph(origin,
    webPage(origin, { path, name: `Réserver un VTC ${atPlace(city.name)}`, about: { "@type": "City", name: city.name, ...(geo ? { geo: { "@type": "GeoCoordinates", latitude: geo.lat, longitude: geo.lon } } : {}), ...(department ? { containedInPlace: { "@type": "AdministrativeArea", name: department.name, ...(region ? { containedInPlace: { "@type": "AdministrativeArea", name: region.name } } : {}) } } : {}) }, description: advice, checked: guide?.checked, cites: [...(guide?.sources.map((x) => x.url) ?? []), ...(geo ? localCitations() : [])] }),
    breadcrumbs(origin, crumbs),
    {
      "@type": "ItemList", name: `Chauffeurs VTC ${atPlace(city.name)}`, numberOfItems: city.drivers.length,
      itemListElement: city.drivers.map((d, i) => ({
        "@type": "ListItem", position: i + 1,
        item: driverService(origin, d, { "@type": "City", name: city.name }),
      })),
    },
    faqSchema(faq),
  );
  const lead = "Comparez les prix de votre trajet, puis réservez. Si le chauffeur est libre, la course est confirmée aussitôt.";
  return (
    <main className="epure">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
      <Breadcrumbs items={crumbs} />
      <SceneHero compact title={`Réserver un VTC ${atPlace(city.name)}`} lead={prices ? priceShort(prices) : lead}>
        <BookingStart city={city.slug} account={hasFullApp(process.env)} />
        {hubs.length > 0 && <HeroLinks label="Départs fréquents" links={hubs.slice(0, 3).map((h) => ({ icon: h.kind === "aeroport" ? "plane" as const : "train" as const, label: h.name, detail: "Aller ou retour", href: `${path}/${h.slug}` }))} />}
      </SceneHero>
      <LocalPageNav items={[{id:"chauffeurs",label:"Chauffeurs"},{id:"prix",label:"Prix",show:!!prices},{id:"destinations",label:"Destinations",show:!!destinations},{id:"en-bref",label:"Gares et aéroports",show:hasCityPage(city.slug)},{id:"conseil-local",label:"Conseils",show:!!advice},{id:"route",label:"Temps de route",show:roads.length > 0},{id:"questions",label:"Questions"}]} />
      <div className="mx-auto grid w-full max-w-4xl gap-12 px-5 pb-14 sm:gap-16">
      <section id="chauffeurs" aria-labelledby="titre-chauffeurs" className="grid scroll-mt-24 gap-4">
        <div>
          <h2 id="titre-chauffeurs" className="text-2xl">{city.drivers.length > 1 ? `${city.drivers.length} chauffeurs ${atPlace(city.name)}` : `Votre chauffeur ${atPlace(city.name)}`}</h2>
          <p className="mt-1 text-muted">Chauffeurs indépendants, vérifiés par Relais VTC.</p>
        </div>
        <DriverList drivers={city.drivers} photos={photos} facts={facts} />
      </section>
      {prices && <PriceTable data={prices} />}
      {destinations && <DestinationTable data={destinations} />}
      {hasCityPage(city.slug) && <CityBrief slug={city.slug} />}
      <Facts title={`Bien préparer votre trajet ${atPlace(city.name)}`} facts={reperes} />
      {advice && <LocalTravelAdvice advice={{ title: `Votre trajet ${atPlace(city.name)}`, text: advice }} links={[{href:"#chauffeurs",label:"Comparer les chauffeurs"},{href:"#questions",label:"Questions locales"}]} />}
      <RoadTimes rows={roads} />
      {hasCityPage(city.slug) && <CityEvents slug={city.slug} today={today} />}
      <FaqList faq={faq} />
      <ContextualTransferLinks links={cityAirportLinks(city.slug)} />
      <GuideLinks guides={guidesFor("ville")} />
      {towns.length > 0 && (
        <section aria-labelledby="communes" className="grid gap-3">
          <h2 id="communes" className="text-2xl">Dans toute la métropole</h2>
          <p className="max-w-prose text-muted">Le départ ou l&apos;arrivée peut être à {towns.slice(0, -1).join(", ")} ou {towns.at(-1)}. Pour un trajet plus long, saisissez l&apos;adresse : vous verrez le prix, et si la course est confirmée aussitôt.</p>
        </section>
      )}
      <RelatedLinks links={[...(hasCityPage(city.slug) ? nearCities(city.slug).map((c) => ({ href: cityPath(c.slug), label: c.name })) : []), ...tripsOf(city.slug).map((t) => ({ href: tripPath(t.slug), label: t.title })), ...(parent && department ? [{ href: parent.path, label: `Tous les chauffeurs VTC ${department.inName}` }] : []), ...(region ? [{ href: regionPath(region.slug), label: `VTC ${region.name} : aéroports, gares et événements` }] : []), { href: "/chauffeurs", label: "Annuaire des chauffeurs VTC en France" }]} />
      {guide && <Sources sources={guide.sources} checked={guide.checked} />}
      {geo && <LocalDataSources />}
      </div>
    </main>
  );
}
