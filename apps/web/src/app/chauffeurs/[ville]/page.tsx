import { Breadcrumbs } from "@/components/breadcrumbs";
import { BookingStart } from "@/components/booking-start";
import { GuideLinks } from "@/components/guide-links";
import { RoadTimes } from "@/components/road-times";
import { Sources } from "@/components/sources";
import { DestinationTable, DriverList, Facts, FaqList, PriceTable, RelatedLinks } from "@/components/local-page";
import { HeroLinks, SceneHero } from "@/components/scene-hero";
import { FILM_NANTES } from "@/film/plans";
import { cityBySlug, departmentByCode, hubsOfCity, regionOfDepartment } from "@relais/shared";
import { ordersOpenIn } from "@/lib/orders/orders";
import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { CITY_ALIASES, cityGuide } from "@/lib/city-guides";
import { getCity } from "@/lib/directory";
import { guidesFor } from "@/lib/guides";
import { hasFullApp } from "@/lib/pilot-config";
import { roadTimes } from "@/lib/road-times";
import { tripPath, tripsOf } from "@/lib/trips";
import { cityFacts, cityFaq, isApproved, townsAround } from "@/lib/local-content";
import { regionPath } from "@/lib/region-content";
import { getDestinationPrices, getLocalPrices, priceAnswer, priceShort } from "@/lib/local-prices";
import { breadcrumbs, departmentPath, driverService, faqSchema, pageGraph, publicOrigin, publicPage, webPage } from "@/lib/seo";
import { fitTitle } from "@/lib/seo-paths";
import { cityCrumbs } from "@/lib/territory";
import { publicFacts } from "@/lib/drivers/showcase";
import { photoUrl } from "@/lib/vehicles/photos";
import { CityWaiting } from "../city-waiting";

// Lu à chaque demande : l'annuaire suit les validations et les retraits sans attendre.
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ ville: string }> }): Promise<Metadata> {
  const city = await getCity((await params).ville);
  if (!city) {
    const slug = (await params).ville, known = slug === "nantes" || cityGuide(slug) ? cityBySlug(slug) : null;
    // Sans chauffeur : la page aide à arriver, elle n'est pas proposée aux moteurs, ses liens restent suivis.
    return known ? publicPage({ exact: true, approved: false, path: `/chauffeurs/${slug}`, title: `Arriver à ${known.name} : gare, aéroport et VTC`, description: `Gare, aéroport et temps de route pour ${known.name}. La page indique si un VTC y est réservable aujourd'hui.` }) : { title: "Ville introuvable", robots: { index: false } };
  }
  return publicPage({
    exact: true, title: fitTitle(`VTC ${city.name} : réserver un chauffeur, prix affiché`, `VTC ${city.name} : chauffeurs et prix`),
    description: `Réservez un chauffeur VTC à ${city.name} pour l'aéroport, la gare ou une autre adresse. Prix affiché avant votre demande, course confirmée par le chauffeur.`,
    path: `/chauffeurs/${city.slug}`,
    approved: isApproved(`/chauffeurs/${city.slug}`),
  });
}

export default async function CityPage({ params }: { params: Promise<{ ville: string }> }) {
  const city = await getCity((await params).ville);
  if (!city) {
    const slug = (await params).ville, guide = cityGuide(slug);
    if (CITY_ALIASES[slug]) permanentRedirect(`/chauffeurs/${CITY_ALIASES[slug]}`);
    if (slug === "nantes" || guide) return <CityWaiting slug={slug} roads={await roadTimes(guide?.roads ?? [])} orders={await ordersOpenIn(cityBySlug(slug)!.department)} />;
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
  const origin = publicOrigin(), path = `/chauffeurs/${city.slug}`, hubs = hubsOfCity(city.slug), towns = townsAround(city.slug), reperes = guide?.facts ?? cityFacts(city.slug);
  const common = cityFaq(city.name, prices ? priceAnswer(prices) : ""), faq = guide ? [...guide.faq, ...common.slice(0, 2)] : common;
  const department = departmentByCode(cityBySlug(city.slug)?.department ?? city.drivers.find((d) => d.department)?.department);
  const parent = department && department.code !== "75" ? { name: `VTC ${department.name}`, path: departmentPath(department.slug) } : null;
  const crumbs = cityCrumbs(department, city);
  const jsonLd = pageGraph(origin,
    webPage(origin, { path, name: `Réserver un VTC à ${city.name}`, about: { "@type": "City", name: city.name }, checked: guide?.checked, cites: guide?.sources.map((x) => x.url) }),
    breadcrumbs(origin, crumbs),
    {
      "@type": "ItemList", name: `Chauffeurs VTC à ${city.name}`, numberOfItems: city.drivers.length,
      itemListElement: city.drivers.map((d, i) => ({
        "@type": "ListItem", position: i + 1,
        item: driverService(origin, d, { "@type": "City", name: city.name }),
      })),
    },
    faqSchema(faq),
  );
  const lead = "Comparez les prix de votre trajet, puis réservez. Si le chauffeur est libre, la course est confirmée aussitôt.";
  const nantes = city.slug === "nantes", region = department && regionOfDepartment(department.code);
  return (
    <main className="epure">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
      <Breadcrumbs items={crumbs} />
      <SceneHero compact cinematic={nantes} film={nantes ? FILM_NANTES : undefined} title={`Réserver un VTC à ${city.name}`} lead={prices ? priceShort(prices) : lead}>
        <BookingStart city={city.slug} account={hasFullApp(process.env)} />
        {hubs.length > 0 && <HeroLinks label="Départs fréquents" links={hubs.slice(0, 3).map((h) => ({ icon: h.kind === "aeroport" ? "plane" as const : "train" as const, label: h.name, detail: "Aller ou retour", href: `${path}/${h.slug}` }))} />}
      </SceneHero>
      <div className={`mx-auto grid w-full max-w-4xl gap-12 px-5 pb-14 sm:gap-16 ${nantes ? "pt-12 sm:pt-16" : ""}`}>
      <section id="chauffeurs" aria-labelledby="titre-chauffeurs" className="grid scroll-mt-6 gap-4">
        <div>
          <h2 id="titre-chauffeurs" className="text-2xl">{city.drivers.length > 1 ? `${city.drivers.length} chauffeurs à ${city.name}` : `Votre chauffeur à ${city.name}`}</h2>
          <p className="mt-1 text-muted">Chauffeurs indépendants, vérifiés par Relais VTC.</p>
        </div>
        <DriverList drivers={city.drivers} photos={photos} facts={facts} />
      </section>
      {prices && <PriceTable data={prices} />}
      {destinations && <DestinationTable data={destinations} />}
      <Facts title={`Bien préparer votre trajet à ${city.name}`} facts={reperes} />
      <RoadTimes rows={roads} />
      <FaqList faq={faq} />
      <GuideLinks guides={guidesFor("ville")} />
      {towns.length > 0 && (
        <section aria-labelledby="communes" className="grid gap-3">
          <h2 id="communes" className="text-2xl">Dans toute la métropole</h2>
          <p className="max-w-prose text-muted">Le départ ou l&apos;arrivée peut être à {towns.slice(0, -1).join(", ")} ou {towns.at(-1)}. Pour un trajet plus long, saisissez l&apos;adresse : vous verrez le prix, et si la course est confirmée aussitôt.</p>
        </section>
      )}
      <RelatedLinks links={[...tripsOf(city.slug).map((t) => ({ href: tripPath(t.slug), label: t.title })), ...(parent && department ? [{ href: parent.path, label: `Tous les chauffeurs VTC ${department.inName}` }] : []), ...(region ? [{ href: regionPath(region.slug), label: `VTC ${region.name} : aéroports, gares et événements` }] : []), { href: "/chauffeurs", label: "Annuaire des chauffeurs VTC en France" }]} />
      {guide && <Sources sources={guide.sources} checked={guide.checked} />}
      </div>
    </main>
  );
}
