import { regionalAirportPath } from "@/lib/regional-airport-content";
import { LocalTravelAdvice, LocalDataSources, LocalPageNav } from "@/components/local-editorial";
import { REGION_TRAVEL_ADVICE, localCitations, localDescription, localSearchSummary } from "@/lib/local-editorial";
import { GuideLinks } from "@/components/guide-links";
import { choiceGuides } from "@/lib/guides";
import { TripLinks } from "@/components/trip-links";
import { tripsFrom } from "@/lib/trips";
import { regionBySlug, REGIONS, toParisLocal } from "@relais/shared";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { EventList } from "@/components/event-list";
import { Chevron } from "@/components/icons";
import { DriverList } from "@/components/local-page";
import { RegionMap, type MapPlace } from "@/components/region-map";
import { SceneHero, Section } from "@/components/scene-hero";
import { TerritoryStatus } from "@/components/territory-status";
import { btn } from "@/components/ui";
import { citiesOf, cityPath, hasCityPage } from "@/lib/city-view";
import { driversOfRegion, getStaticDirectory, groupByDepartment } from "@/lib/directory";
import { departmentsOfRegion, prefectureOf } from "@/lib/department-view";
import { SHAPES } from "@/lib/france-map";
import { neighbours } from "@/lib/france-map-neighbours";
import { publicFacts } from "@/lib/drivers/showcase";
import { isApproved } from "@/lib/local-content";
import { eventsOf, IATA, regionFaq, regionHubs, regionPath, TIPS, type RegionHub } from "@/lib/region-content";
import { breadcrumbs, departmentPath, driverService, faqSchema, pageGraph, publicOrigin, publicPage, webPage } from "@/lib/seo";
import { DRIVER_HOME } from "@/lib/site-space";
import { fitTitle } from "@/lib/seo-paths";
import { ordersOpen } from "@/lib/orders/orders";
import { regionCrumbs, servedDepartments } from "@/lib/territory";

// Gardée cinq minutes, et refaite aussitôt quand XCELL valide ou suspend un chauffeur. La base n'est pas interrogée à chaque visite.
export const revalidate = 300;
export const generateStaticParams = () => REGIONS.map((r) => ({ region: r.slug }));
type Params = Promise<{ region: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const r = regionBySlug((await params).region);
  if (!r) return { title: "Région introuvable", robots: { index: false } };
  const drivers = driversOfRegion(await getStaticDirectory(), r).length, orders = drivers === 0 && await ordersOpen([`region:${r.slug}`, "france"]), path = regionPath(r.slug);
  const advice = REGION_TRAVEL_ADVICE[r.slug]!;
  return publicPage({
    path, exact: true, approved: isApproved(path),
    title: drivers > 0 ? fitTitle(`VTC ${r.name} : chauffeur privé, aéroports, gares`, `VTC ${r.name} : chauffeur privé et gares`) : fitTitle(`Arriver ${r.inName} : aéroports, gares, VTC`, `${r.name} : aéroports, gares et VTC`),
    description: localDescription(drivers > 0 ? `VTC ${r.name}` : `Arriver ${r.inName}`, localSearchSummary("region", r.slug, `${advice.title}. ${advice.text}`), drivers > 0 || orders),
  });
}

export default async function RegionPage({ params }: { params: Params }) {
  const r = regionBySlug((await params).region);
  if (!r) notFound();
  const today = toParisLocal(new Date()).slice(0, 10), drivers = driversOfRegion(await getStaticDirectory(), r), open = drivers.length > 0, orders = !open && await ordersOpen([`region:${r.slug}`, "france"]), bookable = open || orders;
  const { airports, stations } = regionHubs(r), events = eventsOf(r.slug, today), faq = regionFaq(r, drivers.length, today, orders);
  const advice = REGION_TRAVEL_ADVICE[r.slug]!;
  const facts = open ? await publicFacts() : new Map<string, string[]>(), served = servedDepartments(drivers), crumbs = regionCrumbs(r), heading = open ? `VTC ${r.name}` : `Arriver ${r.inName}`;
  const cities = groupByDepartment(drivers).filter((d) => r.departments.includes(d.department.code)).flatMap((d) => d.cities), departments = departmentsOfRegion(r.departments);
  const origin = publicOrigin(), path = regionPath(r.slug);
  const place = (h: RegionHub): MapPlace => ({ id: h.slug, name: h.name, note: h.note, lat: h.lat, lon: h.lon, kind: h.kind, ...(bookable ? { to: `/reserver?vers=${h.slug}`, from: `/reserver?depuis=${h.slug}` } : {}) });
  const jsonLd = pageGraph(origin,
    breadcrumbs(origin, crumbs),
    webPage(origin, { path, name: heading, type: "CollectionPage", about: { "@type": "AdministrativeArea", name: r.name }, description: advice.text, cites: localCitations() }),
    { "@type": "ItemList", name: `Aéroports et gares ${r.inName}`, numberOfItems: airports.length + stations.length,
      itemListElement: [...airports, ...stations].map((h, i) => ({ "@type": "ListItem", position: i + 1, item: { "@type": h.kind === "aeroport" ? "Airport" : "TrainStation", name: h.name, ...(IATA[h.slug] ? { iataCode: IATA[h.slug] } : {}), geo: { "@type": "GeoCoordinates", latitude: h.lat, longitude: h.lon }, address: { "@type": "PostalAddress", addressLocality: h.cityName, addressRegion: r.name, addressCountry: "FR" } } })) },
    ...(open ? [{ "@type": "ItemList", name: `Chauffeurs VTC ${r.inName}`, numberOfItems: drivers.length, itemListElement: drivers.map((x, i) => ({ "@type": "ListItem", position: i + 1, item: driverService(origin, x, { "@type": "AdministrativeArea", name: r.name }) })) }] : []),
    faqSchema(faq),
  );
  const others = neighbours(r);
  const trips = tripsFrom(r.departments);
  return (
    <main className="epure">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
      <Breadcrumbs items={crumbs} />
      <SceneHero compact title={heading} lead={TIPS[r.slug]!}>
        <TerritoryStatus drivers={drivers.length} orders={orders} />
        {bookable ? <Link href="/reserver" className={btn.primary + " min-h-13 rounded-full px-8"}>Réserver</Link> : <Link href="/#regions" className={btn.secondary + " min-h-13 rounded-full px-8"}>Voir les autres régions</Link>}
      </SceneHero>
      <LocalPageNav items={[{id:"chauffeurs",label:"Chauffeurs",show:open},{id:"aeroports",label:"Aéroports"},{id:"gares",label:"Gares"},{id:"conseil-local",label:"Conseils"},{id:"departements",label:"Départements"},{id:"trajets",label:"Trajets",show:trips.length > 0},{id:"evenements",label:"Événements"},{id:"questions",label:"Questions"}]} />
      <div className="mx-auto max-w-6xl px-5 pb-20 pt-4 sm:pb-32">
        <RegionMap shape={{ box: SHAPES[r.code]!.box, d: SHAPES[r.code]!.d }} sections={[{ id: "aeroports", title: "Aéroports", places: airports.map(place) }, { id: "gares", title: "Gares", places: stations.map(place) }]}
          events={events.map((x) => ({ id: x.name, name: `${x.name}, ${x.city}`, note: "", lat: x.lat, lon: x.lon, kind: "evenement" as const }))} />
      </div>
      {airports.length > 0 && <section className="mx-auto grid max-w-6xl gap-5 px-5 pb-12" aria-labelledby="guides-aeroports"><h2 id="guides-aeroports" className="text-2xl">Transferts depuis les aéroports de la région</h2><ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{airports.map(h=>{const href=regionalAirportPath(h.slug);return href?<li key={h.slug}><Link className="flex items-center justify-between gap-3 rounded-xl border border-line bg-raised p-4 hover:bg-sunken" href={href}><span>{h.name}</span><Chevron/></Link></li>:null;})}</ul></section>}
      {open && <Section id="chauffeurs" title={drivers.length > 1 ? "Vos chauffeurs." : "Votre chauffeur."} lead="Indépendants, vérifiés par Relais VTC. Chacun fixe ses tarifs.">
        <DriverList drivers={drivers} photos={drivers.map(() => null)} facts={facts} showCity />
        {cities.length > 0 && <ul className="mt-6 flex flex-wrap gap-x-7">{cities.map((c) => <li key={c.slug}><Link href={`/chauffeurs/${c.slug}`} className={btn.quiet}>VTC {c.name}<Chevron /></Link></li>)}</ul>}
      </Section>}
      <div className="mx-auto max-w-6xl px-5 pb-10"><LocalTravelAdvice advice={advice} links={[{href:"#departements",label:"Choisir un département"},...(bookable ? [{href:"/reserver",label:"Préparer une réservation"}] : [{href:"#aeroports",label:"Comparer les aéroports"}]),{href:"#questions",label:"Questions locales"}]} /></div>
      <Section id="departements" title="Départements et grandes villes." lead="Ouvrez un département pour ses gares et ses lieux connus, ou allez droit à une ville.">
        <ul className="grid gap-x-14 border-t border-line sm:grid-cols-2">
          {departments.map((d) => { const towns = citiesOf(d.code).filter((c) => hasCityPage(c.slug) && c.name !== d.name);
            return <li key={d.code} className="border-b border-line pb-3"><Link href={departmentPath(d.slug)} className="epure-ligne flex min-h-16 items-center gap-3 rounded-xl px-3 py-2"><span className="w-8 shrink-0 text-sm tabular-nums text-muted">{d.code}</span><span className="min-w-0 flex-1 text-lg font-medium">{d.name}</span>{served.has(d.code) && <span className="rounded-full bg-brand-soft px-2.5 py-1 text-xs font-medium text-brand">Desservi</span>}<Chevron /></Link>
              {towns.length > 0 ? <ul aria-label={`Villes : ${d.name}`} className="flex flex-wrap gap-x-5 pl-14 pr-3">{towns.map((c) => <li key={c.slug}><Link href={cityPath(c.slug)} className="inline-flex min-h-11 items-center text-muted underline decoration-line underline-offset-4 hover:text-ink hover:decoration-current">{c.name}</Link></li>)}</ul>
                : prefectureOf(d) !== d.name && <p className="flex min-h-11 items-center pl-14 text-muted">{prefectureOf(d)}</p>}</li>; })}
        </ul>
      </Section>
      {trips.length > 0 && <Section id="trajets" title="Trajets expliqués." lead="Le lieu de prise en charge, la durée de route et les autres solutions."><TripLinks trips={trips} /></Section>}
      <Section id="evenements" title={`Les rendez‑vous ${r.inName}.`} lead="Le jour précis quand il est publié, sinon la période habituelle. Vérifiez toujours auprès de l’organisateur." tone="gris"><EventList events={events} today={today} /></Section>
      <Section id="questions" title="Vos questions.">
        <dl className="grid gap-x-14 gap-y-9 md:grid-cols-2">
          {faq.map((f) => <div key={f.question}><dt className="text-lg font-semibold tracking-tight">{f.question}</dt><dd className="mt-2 leading-relaxed text-muted">{f.answer}</dd></div>)}
        </dl>
        <div className="mt-16"><GuideLinks title="Taxi, Uber ou chauffeur privé ?" guides={choiceGuides(3)} /></div>
        <nav aria-label="Régions voisines" className="mt-16 flex flex-wrap items-center gap-x-7 border-t border-line pt-6">
          {others.map((o) => <Link key={o.slug} href={regionPath(o.slug)} className={btn.quiet}>{o.name}<Chevron /></Link>)}
          {!open && <Link href={DRIVER_HOME} className={btn.quiet}>Vous êtes chauffeur {r.inName} ?<Chevron /></Link>}
        </nav>
      </Section>
      <div className="mx-auto max-w-6xl px-5 pb-12"><LocalDataSources /></div>
    </main>
  );
}
