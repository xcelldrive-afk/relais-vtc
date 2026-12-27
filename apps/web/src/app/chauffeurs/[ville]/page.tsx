import { DestinationTable, DriverList, FaqList, LocalHero, PriceTable, RelatedLinks } from "@/components/local-page";
import { cityBySlug, departmentByCode, hubsOfCity } from "@relais/shared";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCity } from "@/lib/directory";
import { cityFaq, isApproved, townsAround } from "@/lib/local-content";
import { getDestinationPrices, getLocalPrices } from "@/lib/local-prices";
import { breadcrumbs, departmentPath, faqSchema, graph, publicOrigin, publicPage } from "@/lib/seo";
import { publicFacts } from "@/lib/drivers/showcase";
import { photoUrl } from "@/lib/vehicles/photos";
import { NantesEmpty } from "../nantes-empty";
import { NantesMarketing } from "@/components/nantes-marketing";

// Lu à chaque demande : l'annuaire suit les validations et les retraits sans attendre.
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ ville: string }> }): Promise<Metadata> {
  const city = await getCity((await params).ville);
  if (!city) return (await params).ville === "nantes" ? publicPage({title: "VTC Nantes : transferts aéroport et gare", description: "Préparez un transfert VTC à Nantes, vers l’aéroport ou la gare. Vérifiez la disponibilité des chauffeurs.", path: "/chauffeurs/nantes", approved: false}) : { title: "Ville introuvable", robots: { index: false } };
  return publicPage({
    title: city.slug === "nantes" ? "VTC Nantes : chauffeur privé, aéroport et gare" : `VTC ${city.name} : réserver un chauffeur, prix affiché`,
    description: city.slug === "nantes" ? "Réservez un chauffeur VTC à Nantes : aéroport Nantes Atlantique (NTE), gare SNCF, centre-ville et Loire-Atlantique. Prix affiché avant votre demande." : `Réservez un chauffeur VTC à ${city.name} pour l’aéroport, la gare ou une autre adresse. Prix affiché avant votre demande, course confirmée par le chauffeur.`,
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
  const origin = publicOrigin(), path = `/chauffeurs/${city.slug}`, hubs = hubsOfCity(city.slug), towns = townsAround(city.slug), faq = cityFaq(city.name);
  const department = departmentByCode(cityBySlug(city.slug)?.department ?? city.drivers.find((d) => d.department)?.department);
  const parent = department && department.code !== "75" ? { name: `VTC ${department.name}`, path: departmentPath(department.slug) } : null;
  const jsonLd = graph(
    breadcrumbs(origin, [{ name: "Accueil", path: "/" }, { name: "Annuaire des chauffeurs VTC", path: "/chauffeurs" }, ...(parent ? [parent] : []), { name: `VTC ${city.name}`, path }]),
    {
      "@type": "ItemList", name: `Chauffeurs VTC à ${city.name}`, numberOfItems: city.drivers.length,
      itemListElement: city.drivers.map((d, i) => ({
        "@type": "ListItem", position: i + 1,
        item: { "@type": "TaxiService", name: d.company, url: `${origin}/${d.slug}`, areaServed: { "@type": "City", name: city.name }, provider: { "@type": "LocalBusiness", name: d.company } },
      })),
    },
    ...(city.slug === "nantes" ? [{ "@type": "WebPage", name: "VTC Nantes : chauffeur privé, aéroport et gare", url: `${origin}${path}`, inLanguage: "fr-FR", about: { "@type": "City", name: "Nantes", containedInPlace: { "@type": "AdministrativeArea", name: "Loire-Atlantique" } } }] : []),
    faqSchema(faq),
  );
  return (
    <main className="mx-auto grid w-full max-w-6xl gap-12 px-5 pb-14 pt-3 sm:gap-16">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
      <LocalHero
        title={`Réserver un VTC à ${city.name}`}
        lead={city.slug === "nantes" ? "Aéroport Nantes Atlantique, gare SNCF, centre-ville ou métropole : choisissez votre chauffeur vérifié et consultez le prix avant votre demande." : "Choisissez un chauffeur vérifié, voyez le prix de votre trajet, puis envoyez votre demande. Il vous confirme la course."}
        links={[
          ...hubs.map((h) => ({ icon: h.kind === "aeroport" ? "plane" as const : "train" as const, label: h.name, detail: "Aller ou retour", href: `${path}/${h.slug}` })),
          { icon: "pin" as const, label: "Une autre adresse", detail: "Comparer les prix de votre trajet", href: `/reserver?ville=${city.slug}` },
        ]}
      />
      <section id="chauffeurs" aria-labelledby="titre-chauffeurs" className="grid scroll-mt-6 gap-4">
        <div>
          <h2 id="titre-chauffeurs" className="text-2xl">{city.drivers.length > 1 ? `${city.drivers.length} chauffeurs à ${city.name}` : `Votre chauffeur à ${city.name}`}</h2>
          <p className="mt-1 text-muted">Chauffeurs indépendants, vérifiés par Relais VTC.</p>
        </div>
        <DriverList drivers={city.drivers} photos={photos} facts={facts} />
      </section>
      {city.slug === "nantes" && <NantesMarketing />}
      {prices && <PriceTable data={prices} />}
      {destinations && <DestinationTable data={destinations} />}
      <FaqList faq={faq} />
      {towns.length > 0 && (
        <section aria-labelledby="communes" className="grid gap-3">
          <h2 id="communes" className="text-2xl">Dans toute la métropole</h2>
          <p className="max-w-prose text-muted">Le départ ou l&apos;arrivée peut être à {towns.slice(0, -1).join(", ")} ou {towns.at(-1)}. Pour un trajet plus long, saisissez l&apos;adresse : le chauffeur confirme s&apos;il peut le faire.</p>
        </section>
      )}
      <RelatedLinks links={[...(parent && department ? [{ href: parent.path, label: `Tous les chauffeurs VTC ${department.inName}` }] : []), { href: "/chauffeurs", label: "Annuaire des chauffeurs VTC en France" }]} />
    </main>
  );
}
