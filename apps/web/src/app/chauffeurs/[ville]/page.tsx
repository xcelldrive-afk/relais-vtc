import { DestinationTable, DriverList, Facts, FaqList, LocalHero, PriceTable, RelatedLinks } from "@/components/local-page";
import { HeroLinks, SceneHero } from "@/components/scene-hero";
import { FILM_NANTES } from "@/film/plans";
import { cityBySlug, departmentByCode, hubsOfCity, regionOfDepartment } from "@relais/shared";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCity } from "@/lib/directory";
import { cityFacts, cityFaq, isApproved, townsAround } from "@/lib/local-content";
import { regionPath } from "@/lib/region-content";
import { getDestinationPrices, getLocalPrices, priceAnswer, priceShort } from "@/lib/local-prices";
import { breadcrumbs, departmentPath, faqSchema, graph, organization, publicOrigin, publicPage } from "@/lib/seo";
import { publicFacts } from "@/lib/drivers/showcase";
import { photoUrl } from "@/lib/vehicles/photos";
import { NantesEmpty } from "../nantes-empty";

// Lu à chaque demande : l'annuaire suit les validations et les retraits sans attendre.
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ ville: string }> }): Promise<Metadata> {
  const city = await getCity((await params).ville);
  if (!city) return { title: (await params).ville === "nantes" ? "VTC Nantes : ouverture bientôt" : "Ville introuvable", robots: { index: false } };
  return publicPage({
    title: `VTC ${city.name} : réserver un chauffeur, prix affiché`,
    description: `Réservez un chauffeur VTC à ${city.name} pour l'aéroport, la gare ou une autre adresse. Prix affiché avant votre demande, course confirmée par le chauffeur.`,
    path: `/chauffeurs/${city.slug}`,
    approved: isApproved(`/chauffeurs/${city.slug}`),
  });
}

export default async function CityPage({ params }: { params: Promise<{ ville: string }> }) {
  const city = await getCity((await params).ville);
  if (!city) {
    if ((await params).ville === "nantes") return <NantesEmpty />;
    notFound();
  }
  const [photos, prices, facts, destinations] = await Promise.all([
    Promise.all(city.drivers.map((d) => photoUrl(d.photoKey).catch(() => null))),
    getLocalPrices(city.slug, city.drivers).catch(() => null),
    publicFacts(),
    getDestinationPrices(city.slug, city.drivers).catch(() => null),
  ]);
  const origin = publicOrigin(), path = `/chauffeurs/${city.slug}`, hubs = hubsOfCity(city.slug), towns = townsAround(city.slug), reperes = cityFacts(city.slug), faq = cityFaq(city.name, prices ? priceAnswer(prices) : "");
  const department = departmentByCode(cityBySlug(city.slug)?.department ?? city.drivers.find((d) => d.department)?.department);
  const parent = department && department.code !== "75" ? { name: `VTC ${department.name}`, path: departmentPath(department.slug) } : null;
  const jsonLd = graph(
    organization(origin),
    breadcrumbs(origin, [{ name: "Accueil", path: "/" }, { name: "Annuaire des chauffeurs VTC", path: "/chauffeurs" }, ...(parent ? [parent] : []), { name: `VTC ${city.name}`, path }]),
    {
      "@type": "ItemList", name: `Chauffeurs VTC à ${city.name}`, numberOfItems: city.drivers.length,
      itemListElement: city.drivers.map((d, i) => ({
        "@type": "ListItem", position: i + 1,
        item: { "@type": "TaxiService", name: d.company, url: `${origin}/${d.slug}`, areaServed: { "@type": "City", name: city.name }, provider: { "@type": "LocalBusiness", name: d.company } },
      })),
    },
    faqSchema(faq),
  );
  const lead = "Choisissez un chauffeur vérifié, voyez le prix de votre trajet, puis envoyez votre demande. Il vous confirme la course.";
  const links = [
    ...hubs.map((h) => ({ icon: h.kind === "aeroport" ? "plane" as const : "train" as const, label: h.name, detail: "Aller ou retour", href: `${path}/${h.slug}` })),
    { icon: "pin" as const, label: "Une autre adresse", detail: "Comparer les prix de votre trajet", href: `/reserver?ville=${city.slug}` },
  ];
  const nantes = city.slug === "nantes", region = department && regionOfDepartment(department.code);
  return (
    <main className={nantes ? "epure" : undefined}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
      {nantes && <SceneHero film={FILM_NANTES} title="Réserver un VTC à Nantes" lead={prices ? priceShort(prices) : lead} ><HeroLinks label="Votre trajet" links={links} /></SceneHero>}
      <div className={`mx-auto grid w-full max-w-4xl gap-12 px-5 pb-14 sm:gap-16 ${nantes ? "pt-12 sm:pt-16" : "pt-3"}`}>
      {!nantes && <LocalHero title={`Réserver un VTC à ${city.name}`} lead={lead} links={links} />}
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
      <FaqList faq={faq} />
      {towns.length > 0 && (
        <section aria-labelledby="communes" className="grid gap-3">
          <h2 id="communes" className="text-2xl">Dans toute la métropole</h2>
          <p className="max-w-prose text-muted">Le départ ou l&apos;arrivée peut être à {towns.slice(0, -1).join(", ")} ou {towns.at(-1)}. Pour un trajet plus long, saisissez l&apos;adresse : le chauffeur confirme s&apos;il peut le faire.</p>
        </section>
      )}
      <RelatedLinks links={[...(parent && department ? [{ href: parent.path, label: `Tous les chauffeurs VTC ${department.inName}` }] : []), ...(region ? [{ href: regionPath(region.slug), label: `VTC ${region.name} : aéroports, gares et événements` }] : []), { href: "/chauffeurs", label: "Annuaire des chauffeurs VTC en France" }]} />
      </div>
    </main>
  );
}
