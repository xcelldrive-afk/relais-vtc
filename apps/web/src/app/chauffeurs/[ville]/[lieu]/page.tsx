import { formatEuros, hubBySlug, hubsOfCity, type Hub } from "@relais/shared";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@/components/icons";
import { Facts, FaqList, PriceTable, RelatedLinks } from "@/components/local-page";
import { btn, group } from "@/components/ui";
import { getCity } from "@/lib/directory";
import { hubFaq, isApproved, placeFacts } from "@/lib/local-content";
import { getLocalPrices } from "@/lib/local-prices";
import { breadcrumbs, faqSchema, graph, publicOrigin, publicPage } from "@/lib/seo";
import { photoUrl } from "@/lib/vehicles/photos";
import { NantesEmpty } from "../../nantes-empty";

// Lu à chaque demande : l'annuaire suit les validations et les retraits sans attendre.
export const dynamic = "force-dynamic";

type Params = Promise<{ ville: string; lieu: string }>;

/** « à l'aéroport Nantes Atlantique », « à la gare de Nantes ». */
const place = (hub: Hub) => ({ to: `à ${hub.kind === "aeroport" ? "l'" : "la "}${hub.name.replace(/^(Aéroport|Gare)/, (m) => m.toLowerCase())}` });

async function load(params: Params) {
  const { ville, lieu } = await params;
  const hub = hubBySlug(lieu);
  if (!hub || hub.citySlug !== ville) return null;
  const city = await getCity(ville);
  return city ? { hub, city } : null;
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const r = await load(params);
  if (!r) return { title: "Page introuvable", robots: { index: false } };
  const { hub, city } = r;
  const at = place(hub);
  return publicPage({
    title: `VTC ${hub.name} : réservation et prix`,
    description: hub.kind === "aeroport"
      ? `Réservez un chauffeur VTC pour aller ${at.to} ou en revenir. Prix affiché avant votre demande, 60 minutes d'attente gratuites à l'arrivée.`
      : `Réservez un chauffeur VTC pour aller ${at.to} ou en revenir. Prix affiché avant votre demande, 15 minutes d'attente gratuites.`,
    path: `/chauffeurs/${city.slug}/${hub.slug}`,
    approved: isApproved(`/chauffeurs/${city.slug}/${hub.slug}`),
  });
}

export default async function HubPage({ params }: { params: Params }) {
  const r = await load(params);
  if (!r) {
    const { ville, lieu } = await params;
    const hub = hubBySlug(lieu);
    if (ville === "nantes" && hub?.citySlug === ville) return <NantesEmpty place={hub.name} slug={hub.slug} />;
    notFound();
  }
  const { hub, city } = r;
  const origin = publicOrigin(), cityPath = `/chauffeurs/${city.slug}`, isAirport = hub.kind === "aeroport", at = place(hub), faq = hubFaq(hub);
  const [photos, prices] = await Promise.all([
    Promise.all(city.drivers.map((d) => photoUrl(d.photoKey).catch(() => null))),
    getLocalPrices(city.slug, city.drivers).catch(() => null),
  ]);
  const jsonLd = graph(
    breadcrumbs(origin, [{ name: "Accueil", path: "/" }, { name: `VTC ${city.name}`, path: cityPath }, { name: `VTC ${hub.name}`, path: `${cityPath}/${hub.slug}` }]),
    {
      "@type": "ItemList", name: `VTC ${hub.name}`, numberOfItems: city.drivers.length,
      itemListElement: city.drivers.map((d, i) => ({
        "@type": "ListItem", position: i + 1,
        item: {
          "@type": "TaxiService", name: d.company, url: `${origin}/${d.slug}`, provider: { "@type": "LocalBusiness", name: d.company },
          areaServed: [{ "@type": "City", name: city.name }, { "@type": isAirport ? "Airport" : "TrainStation", name: hub.name, geo: { "@type": "GeoCoordinates", latitude: hub.lat, longitude: hub.lon } }],
        },
      })),
    },
    faqSchema(faq),
  );
  return (
    <main className="mx-auto grid w-full max-w-4xl gap-12 px-5 pb-14 pt-3 sm:gap-16">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
      <header className="rounded-3xl bg-deep p-6 text-surface sm:p-10">
        <Link href={cityPath} className="-mt-2 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-mint hover:underline"><Icon name="back" className="size-4" />VTC à {city.name}</Link>
        <h1 className="mt-1 max-w-[16ch] text-[clamp(2.2rem,6vw,3.75rem)] leading-[1.04]">VTC {hub.name}</h1>
        <p className="mt-4 max-w-xl text-lg leading-relaxed text-mist">
          Réservez votre chauffeur pour aller {at.to} ou en revenir. Le prix s&apos;affiche avant votre demande{isAirport ? ", et l'attente est gratuite pendant 60 minutes" : ", et l'attente est gratuite pendant 15 minutes"}.
        </p>
      </header>
      <section aria-labelledby="titre-chauffeurs" className="grid gap-4">
        <div>
          <h2 id="titre-chauffeurs" className="text-2xl">Choisissez votre chauffeur</h2>
          <p className="mt-1 text-muted">Son formulaire s&apos;ouvre avec {hub.name} déjà rempli. Indiquez votre numéro de {isAirport ? "vol" : "train"} dans le message.</p>
        </div>
        <ul className={group}>
          {city.drivers.map((d, i) => (
            <li key={d.slug} className="grid gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
              <div className="flex min-w-0 items-center gap-4">
                {photos[i] && (
                  // eslint-disable-next-line @next/next/no-img-element -- adresse signée de courte durée, seau privé
                  <img src={photos[i]!} alt="" className="size-14 shrink-0 rounded-xl object-cover" />
                )}
                <span className="min-w-0"><span className="block break-words font-medium">{d.company}</span><span className="block text-sm text-muted">{d.vehicle ?? "Véhicule à préciser"}, à partir de {formatEuros(d.minimumCents)}</span></span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Link href={`/${d.slug}?vers=${hub.slug}`} className={btn.primary + " max-sm:px-3"}>Y aller<span className="sr-only"> avec {d.company}</span></Link>
                <Link href={`/${d.slug}?depuis=${hub.slug}`} className={btn.secondary + " max-sm:px-3"}>En revenir<span className="sr-only"> avec {d.company}</span></Link>
              </div>
            </li>
          ))}
        </ul>
      </section>
      {prices && <PriceTable data={prices} />}
      <Facts title={isAirport ? "À savoir pour l'aéroport" : "À savoir pour la gare"} facts={placeFacts(hub.slug)} />
      <FaqList faq={faq} />
      <RelatedLinks links={[{ href: cityPath, label: `Tous les chauffeurs VTC à ${city.name}` }, ...hubsOfCity(city.slug).filter((h) => h.slug !== hub.slug).map((h) => ({ href: `${cityPath}/${h.slug}`, label: `VTC ${h.name}` }))]} />
    </main>
  );
}
