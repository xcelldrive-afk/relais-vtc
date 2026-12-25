import { Chevron } from "@/components/icons";
import { FaqList, LocalHero, PriceTable } from "@/components/local-page";
import { group } from "@/components/ui";
import { formatEuros, hubsOfCity } from "@relais/shared";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCity } from "@/lib/directory";
import { cityFaq, townsAround } from "@/lib/local-content";
import { getLocalPrices } from "@/lib/local-prices";
import { breadcrumbs, faqSchema, graph, publicOrigin, publicPage } from "@/lib/seo";
import { photoUrl } from "@/lib/vehicles/photos";
import { NantesEmpty } from "../nantes-empty";

// Lu à chaque demande : l'annuaire suit les validations et les retraits sans attendre.
export const dynamic = "force-dynamic";

const CATEGORY: Record<string, string> = { berline: "Berline", van: "Van", premium: "Premium", electrique: "Électrique" };

export async function generateMetadata({ params }: { params: Promise<{ ville: string }> }): Promise<Metadata> {
  const city = await getCity((await params).ville);
  if (!city) return { title: "Ville introuvable", robots: { index: false } };
  return publicPage({
    title: `VTC ${city.name} : réserver un chauffeur, prix affiché`,
    description: `Réservez un chauffeur VTC à ${city.name} pour l'aéroport, la gare ou une autre adresse. Prix affiché avant votre demande, course confirmée par le chauffeur.`,
    path: `/chauffeurs/${city.slug}`,
  });
}

export default async function CityPage({ params }: { params: Promise<{ ville: string }> }) {
  const city = await getCity((await params).ville);
  if (!city) {
    if ((await params).ville === "nantes") return <NantesEmpty />;
    notFound();
  }
  const [photos, prices] = await Promise.all([
    Promise.all(city.drivers.map((d) => photoUrl(d.photoKey).catch(() => null))),
    getLocalPrices(city.slug, city.drivers).catch(() => null),
  ]);
  const origin = publicOrigin(), path = `/chauffeurs/${city.slug}`, hubs = hubsOfCity(city.slug), towns = townsAround(city.slug), faq = cityFaq(city.name);
  const jsonLd = graph(
    breadcrumbs(origin, [{ name: "Accueil", path: "/" }, { name: "Chauffeurs VTC par ville", path: "/chauffeurs" }, { name: `VTC ${city.name}`, path }]),
    {
      "@type": "ItemList", name: `Chauffeurs VTC à ${city.name}`, numberOfItems: city.drivers.length,
      itemListElement: city.drivers.map((d, i) => ({
        "@type": "ListItem", position: i + 1,
        item: { "@type": "TaxiService", name: d.company, url: `${origin}/${d.slug}`, areaServed: { "@type": "City", name: city.name }, provider: { "@type": "LocalBusiness", name: d.company } },
      })),
    },
    faqSchema(faq),
  );
  return (
    <main className="mx-auto grid w-full max-w-4xl gap-12 px-5 pb-14 pt-3 sm:gap-16">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
      <LocalHero
        title={`Réserver un VTC à ${city.name}`}
        lead="Choisissez un chauffeur vérifié, voyez le prix de votre trajet, puis envoyez votre demande. Il vous confirme la course."
        links={[
          ...hubs.map((h) => ({ icon: h.kind === "aeroport" ? "plane" as const : "train" as const, label: h.name, detail: "Aller ou retour", href: `${path}/${h.slug}` })),
          { icon: "pin" as const, label: "Une autre adresse", detail: `Voir les chauffeurs de ${city.name}`, href: "#chauffeurs" },
        ]}
      />
      <section id="chauffeurs" aria-labelledby="titre-chauffeurs" className="grid scroll-mt-6 gap-4">
        <div>
          <h2 id="titre-chauffeurs" className="text-2xl">{city.drivers.length > 1 ? `${city.drivers.length} chauffeurs à ${city.name}` : `Votre chauffeur à ${city.name}`}</h2>
          <p className="mt-1 text-muted">Chauffeurs indépendants, vérifiés par Relais VTC.</p>
        </div>
        <ul className={group}>
          {city.drivers.map((d, i) => (
            <li key={d.slug}>
              <Link href={`/${d.slug}`} className="relais-action flex min-h-18 items-center gap-4 px-4 py-3 hover:bg-sunken">
                {photos[i] && (
                  // eslint-disable-next-line @next/next/no-img-element -- adresse signée de courte durée, seau privé
                  <img src={photos[i]!} alt="" className="size-14 shrink-0 rounded-xl object-cover" />
                )}
                <span className="min-w-0 flex-1">
                  <span className="block break-words font-medium">{d.company}</span>
                  <span className="block text-sm text-muted">{[d.vehicle, d.category ? CATEGORY[d.category] ?? d.category : null, d.seats ? `${d.seats} places` : null].filter(Boolean).join(", ") || "Véhicule à préciser"}</span>
                </span>
                <span className="text-right"><span className="block text-xs text-muted">à partir de</span><span className="font-medium tabular-nums">{formatEuros(d.minimumCents)}</span></span>
                <Chevron />
              </Link>
            </li>
          ))}
        </ul>
        <p className="text-sm text-muted">« À partir de » est le minimum de course de chaque chauffeur. Le prix de votre trajet se calcule sur sa page.</p>
      </section>
      {prices && <PriceTable data={prices} />}
      <FaqList faq={faq} />
      {towns.length > 0 && (
        <section aria-labelledby="communes" className="grid gap-3">
          <h2 id="communes" className="text-2xl">Dans toute la métropole</h2>
          <p className="max-w-prose text-muted">Le départ ou l&apos;arrivée peut être à {towns.slice(0, -1).join(", ")} ou {towns.at(-1)}. Pour un trajet plus long, saisissez l&apos;adresse : le chauffeur confirme s&apos;il peut le faire.</p>
        </section>
      )}
    </main>
  );
}
