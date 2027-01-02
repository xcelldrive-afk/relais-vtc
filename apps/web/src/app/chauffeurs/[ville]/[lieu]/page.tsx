import { regionalAirportPath } from "@/lib/regional-airport-content";
import { WestRouteLinks } from "@/components/west-transfer-landing";
import { LocalTravelAdvice, LocalPageNav } from "@/components/local-editorial";
import { HUB_TRAVEL_ADVICE, localDescription, localSearchSummary } from "@/lib/local-editorial";
import { cityBySlug, departmentByCode, formatEuros, hubBySlug, hubPlace, hubsOfCity, type Hub } from "@relais/shared";
import { ordersOpenIn } from "@/lib/orders/orders";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { BookingStart } from "@/components/booking-start";
import { GuideLinks } from "@/components/guide-links";
import { SceneHero } from "@/components/scene-hero";
import { Facts, FaqList, PriceTable, RelatedLinks } from "@/components/local-page";
import { btn, group } from "@/components/ui";
import { getCity } from "@/lib/directory";
import { guidesFor } from "@/lib/guides";
import { hasFullApp } from "@/lib/pilot-config";
import { tripPath, TRIPS } from "@/lib/trips";
import { hubFaq, isApproved, placeFacts } from "@/lib/local-content";
import { getLocalPrices } from "@/lib/local-prices";
import { breadcrumbs, driverService, faqSchema, pageGraph, publicOrigin, publicPage, webPage } from "@/lib/seo";
import { cityCrumbs } from "@/lib/territory";
import { photoUrl } from "@/lib/vehicles/photos";
import { CityWaiting } from "../../city-waiting";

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
    title: `Taxi ou VTC ${hub.name} : prix et transfert`,
    description: HUB_TRAVEL_ADVICE[hub.slug] ? localDescription(`Taxi ou VTC ${hub.name}`, localSearchSummary("hub", hub.slug, HUB_TRAVEL_ADVICE[hub.slug]!.text), true) : hub.kind === "aeroport"
      ? `Taxi ou VTC ? Réservez un chauffeur privé pour aller ${at.to} ou en revenir. Prix affiché, 60 minutes d'attente gratuites à l'arrivée.`
      : `Taxi ou VTC ? Réservez un chauffeur privé pour aller ${at.to} ou en revenir. Prix affiché, 15 minutes d'attente gratuites.`,
    path: `/chauffeurs/${city.slug}/${hub.slug}`,
    approved: isApproved(`/chauffeurs/${city.slug}/${hub.slug}`),
  });
}

export default async function HubPage({ params }: { params: Params }) {
  const r = await load(params);
  if (!r) {
    const { ville, lieu } = await params;
    const hub = hubBySlug(lieu);
    if (ville === "nantes" && hub?.citySlug === ville) return <CityWaiting slug={ville} place={hub} orders={await ordersOpenIn("44")} />;
    notFound();
  }
  const { hub, city } = r;
  const origin = publicOrigin(), cityPath = `/chauffeurs/${city.slug}`, isAirport = hub.kind === "aeroport", faq = hubFaq(hub);
  const [photos, prices] = await Promise.all([
    Promise.all(city.drivers.map((d) => photoUrl(d.photoKey).catch(() => null))),
    getLocalPrices(city.slug, city.drivers).catch(() => null),
  ]);
  const crumbs = [...cityCrumbs(departmentByCode(cityBySlug(city.slug)?.department), city), { name: hub.name, path: `${cityPath}/${hub.slug}` }];
  const advice = HUB_TRAVEL_ADVICE[hub.slug];
  const jsonLd = pageGraph(origin,
    webPage(origin, { path: `${cityPath}/${hub.slug}`, name: `VTC ${hub.name}`, description: advice?.text, about: { "@type": isAirport ? "Airport" : "TrainStation", name: hub.name, geo: { "@type": "GeoCoordinates", latitude: hub.lat, longitude: hub.lon } } }),
    breadcrumbs(origin, crumbs),
    {
      "@type": "ItemList", name: `VTC ${hub.name}`, numberOfItems: city.drivers.length,
      itemListElement: city.drivers.map((d, i) => ({
        "@type": "ListItem", position: i + 1,
        item: driverService(origin, d, [{ "@type": "City", name: city.name }, { "@type": isAirport ? "Airport" : "TrainStation", name: hub.name, geo: { "@type": "GeoCoordinates", latitude: hub.lat, longitude: hub.lon } }]),
      })),
    },
    faqSchema(faq),
  );
  return (
    <main className="epure">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
      <Breadcrumbs items={crumbs} />
      <SceneHero compact title={`VTC ${hub.name}`} lead={`Le prix s’affiche avant votre demande. ${isAirport ? "60" : "15"} minutes d’attente gratuites.`} journey={{from:isAirport?"airport":"station",to:"address"}}>
        <BookingStart from={hubPlace(hub)} city={city.slug} account={hasFullApp(process.env)} />
      </SceneHero>
      <LocalPageNav items={[{id:"titre-chauffeurs",label:"Chauffeurs"},{id:"prix",label:"Prix",show:!!prices},{id:"reperes",label:"Repères",show:placeFacts(hub.slug).length > 0},{id:"conseil-local",label:"Conseils",show:!!advice},{id:"questions",label:"Questions"}]} />
      <div className="mx-auto grid w-full max-w-4xl gap-12 px-5 pb-14 sm:gap-16">
      <section aria-labelledby="titre-chauffeurs" className="grid gap-4">
        <div>
          <h2 id="titre-chauffeurs" className="scroll-mt-24 text-2xl">Choisissez votre chauffeur</h2>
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
      {advice && <LocalTravelAdvice advice={advice} links={[{href:"#titre-chauffeurs",label:"Comparer les chauffeurs"},{href:cityPath,label:`Transferts à ${city.name}`},{href:"#questions",label:"Questions locales"}]} />}
      <section className="grid gap-3 rounded-2xl border border-line bg-raised p-5 sm:p-7">
        <h2 className="text-xl">{isAirport ? "Taxi aéroport ou VTC sur réservation ?" : "Taxi gare ou VTC sur réservation ?"}</h2>
        <p className="text-muted">Pour un départ immédiat, consultez la station de taxis. Pour un trajet planifié, comparez les offres des chauffeurs VTC. Relais VTC ne réserve pas de taxis.</p>
        <Link className={btn.secondary + " w-fit"} href={isAirport ? "/guides/taxi-aeroport" : "/guides/taxi-gare"}>Comparer taxi et VTC</Link>
      </section>
      <FaqList faq={faq} />
      <GuideLinks guides={guidesFor(isAirport ? "avion" : "train")} />
      {isAirport && regionalAirportPath(hub.slug) && <Link className={btn.secondary+" w-fit"} href={regionalAirportPath(hub.slug)!}>Transferts et destinations depuis cet aéroport</Link>}
      {hub.slug === "aeroport-nantes-atlantique" && <WestRouteLinks/>}
      <RelatedLinks links={[{ href: cityPath, label: `Tous les chauffeurs VTC à ${city.name}` }, ...hubsOfCity(city.slug).filter((h) => h.slug !== hub.slug).map((h) => ({ href: `${cityPath}/${h.slug}`, label: `VTC ${h.name}` })), ...TRIPS.filter((t) => t.from === hub.slug || t.to === hub.slug).map((t) => ({ href: tripPath(t.slug), label: t.title }))]} />
      </div>
    </main>
  );
}
