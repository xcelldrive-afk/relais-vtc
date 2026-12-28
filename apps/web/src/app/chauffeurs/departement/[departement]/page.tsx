import { LocalTravelAdvice, LocalDataSources, LocalPageNav } from "@/components/local-editorial";
import { DEPARTMENT_TRAVEL_ADVICE, localCitations, localDescription, localSearchSummary } from "@/lib/local-editorial";
import { ContextualTransferLinks } from "@/components/contextual-transfer-links";
import { departmentAirportLinks } from "@/lib/internal-links";
import { regionalAirportPath } from "@/lib/regional-airport-content";
import { GuideLinks } from "@/components/guide-links";
import { choiceGuides } from "@/lib/guides";
import { TripLinks } from "@/components/trip-links";
import { tripsFrom } from "@/lib/trips";
import { departmentBySlug, DEPARTMENTS, regionOfDepartment, toParisLocal } from "@relais/shared";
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
import { citiesOf, cityAirports, cityPath, cityPopulation, cityStations, hasCityPage, kmLabel } from "@/lib/city-view";
import { DEPARTMENT_CONTENT } from "@/lib/department-content";
import { DEPARTMENT_DATA } from "@/lib/department-data";
import { airportsNear, departmentAnswers, eventsIn, nearDepartments, ofPlace, prefectureOf, siteAccess, stationsOf } from "@/lib/department-view";
import { getDepartment, getStaticDirectory } from "@/lib/directory";
import { publicFacts } from "@/lib/drivers/showcase";
import { isApproved } from "@/lib/local-content";
import { IATA, regionPath } from "@/lib/region-content";
import { breadcrumbs, departmentPath, driverService, faqSchema, pageGraph, publicOrigin, publicPage, webPage } from "@/lib/seo";
import { fitTitle } from "@/lib/seo-paths";
import { ordersOpenIn } from "@/lib/orders/orders";
import { DRIVER_HOME } from "@/lib/site-space";
import { departmentCrumbs, departmentIndexable } from "@/lib/territory";

// Gardée cinq minutes, et refaite aussitôt quand XCELL valide ou suspend un chauffeur. La base n'est pas interrogée à chaque visite.
export const revalidate = 300;
export const generateStaticParams = () => DEPARTMENTS.map((d) => ({ departement: d.slug }));

type Params = Promise<{ departement: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const d = departmentBySlug((await params).departement);
  if (!d) return { title: "Département introuvable", robots: { index: false } };
  const drivers = (await getDepartment(d.slug, getStaticDirectory))?.drivers.length ?? 0, orders = drivers === 0 && await ordersOpenIn(d.code), path = departmentPath(d.slug);
  const advice = DEPARTMENT_TRAVEL_ADVICE[d.code]!;
  return publicPage({
    path, exact: true, approved: isApproved(path) && departmentIndexable(d.code, drivers > 0),
    title: drivers > 0
      ? fitTitle(`VTC ${d.name} (${d.code}) : chauffeur privé, gares, aéroports`, `VTC ${d.name} (${d.code}) : chauffeur privé, gares`, `VTC ${d.name} (${d.code}) : chauffeurs et gares`)
      : fitTitle(`Arriver ${d.inName} (${d.code}) : gares, aéroports, VTC`, `${d.name} (${d.code}) : gares, aéroports et VTC`),
    description: localDescription(drivers > 0 ? `VTC ${d.name}` : `Arriver ${d.inName}`, localSearchSummary("departement", d.code, `${advice.title}. ${advice.text}`), drivers > 0 || orders),
  });
}

export default async function DepartmentPage({ params }: { params: Params }) {
  const department = departmentBySlug((await params).departement);
  if (!department) notFound();
  const { code, name, inName, slug } = department, region = regionOfDepartment(code)!, today = toParisLocal(new Date()).slice(0, 10);
  const found = await getDepartment(slug, getStaticDirectory), drivers = found?.drivers ?? [], cities = found?.cities ?? [], open = drivers.length > 0, orders = !open && await ordersOpenIn(code), bookable = open || orders;
  const { tip } = DEPARTMENT_CONTENT[code]!, data = DEPARTMENT_DATA[code]!, pref = prefectureOf(department), access = siteAccess(code), idf = region.slug === "ile-de-france";
  const airports = airportsNear(code), stations = stationsOf(code), events = eventsIn(code, today), faq = departmentAnswers(department, drivers.length, today, orders), near = nearDepartments(code);
  const advice = DEPARTMENT_TRAVEL_ADVICE[code]!;
  const facts = open ? await publicFacts() : new Map<string, string[]>();
  const origin = publicOrigin(), path = departmentPath(slug), crumbs = departmentCrumbs(department);
  const book = (hub: { slug: string; citySlug: string } | null) => (bookable && hub ? { to: `/reserver?vers=${hub.slug}`, from: `/reserver?depuis=${hub.slug}`, ...(cities.some((c) => c.slug === hub.citySlug) ? { page: `/chauffeurs/${hub.citySlug}/${hub.slug}` } : {}) } : {});
  const airportPlaces: MapPlace[] = airports.map((h) => ({ id: h.slug, name: h.name, note: `${IATA[h.slug]}, à ${h.km} km ${ofPlace(pref)}, à vol d'oiseau`, lat: h.lat, lon: h.lon, kind: "aeroport", off: !h.inside, ...book(h) }));
  const stationPlaces: MapPlace[] = stations.map((s) => ({ id: s.id, name: s.name, note: "", lat: s.lat, lon: s.lon, kind: "gare", ...book(s.hub) }));
  const area = { "@type": "AdministrativeArea", name, containedInPlace: { "@type": "AdministrativeArea", name: region.name } }, heading = open ? `VTC ${name}` : `Arriver ${inName}`;
  const jsonLd = pageGraph(origin,
    breadcrumbs(origin, crumbs),
    webPage(origin, { path, name: heading, type: "WebPage", about: area, description: advice.text, cites: localCitations() }),
    { "@type": "ItemList", name: inName.startsWith("à") ? `Gares et aéroports de ${name}` : `Gares et aéroports pour aller ${inName}`, numberOfItems: airports.length + stations.length,
      itemListElement: [
        ...airports.map((h) => ({ "@type": "Airport", name: h.name, iataCode: IATA[h.slug], geo: { "@type": "GeoCoordinates", latitude: h.lat, longitude: h.lon } })),
        ...stations.map((s) => ({ "@type": "TrainStation", name: s.name, geo: { "@type": "GeoCoordinates", latitude: s.lat, longitude: s.lon }, containedInPlace: area })),
      ].map((item, i) => ({ "@type": "ListItem", position: i + 1, item })) },
    ...(open ? [{ "@type": "ItemList", name: `Chauffeurs VTC ${inName}`, numberOfItems: drivers.length, itemListElement: drivers.map((x, i) => ({ "@type": "ListItem", position: i + 1, item: driverService(origin, x, { "@type": "AdministrativeArea", name }) })) }] : []),
    faqSchema(faq),
  );
  const trips = tripsFrom([code]), listed = new Set(citiesOf(code).map((c) => c.name)), others = data.towns.filter(([t]) => !listed.has(t));
  return (
    <main className="epure">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
      <Breadcrumbs items={crumbs} />
      <SceneHero compact title={heading} lead={tip}>
        <TerritoryStatus drivers={drivers.length} orders={orders} />
        {bookable ? <Link href="/reserver" className={btn.primary + " min-h-13 px-8"}>Réserver</Link> : <Link href={regionPath(region.slug)} className={btn.secondary + " min-h-13 px-8"}>Voir la région {region.name}</Link>}
      </SceneHero>
      <LocalPageNav items={[{id:"chauffeurs",label:"Chauffeurs",show:open},{id:"gares",label:"Gares",show:stationPlaces.length > 0},{id:"aeroports",label:"Aéroports"},{id:"conseil-local",label:"Conseils"},{id:"lieux",label:"Destinations"},{id:"villes",label:"Villes"},{id:"trajets",label:"Trajets",show:trips.length > 0},{id:"evenements",label:"Événements",show:events.length > 0},{id:"questions",label:"Questions"}]} />
      <div className="mx-auto max-w-6xl px-5 pb-20 pt-4 sm:pb-32">
        <RegionMap shape={{ box: data.box, d: data.d }} sections={[...(stationPlaces.length ? [{ id: "gares", title: "Gares", places: stationPlaces }] : []), { id: "aeroports", title: airports.every((h) => h.inside) ? "Aéroports" : "Aéroports les plus proches", places: airportPlaces }]}
          events={events.map((x) => ({ id: x.name, name: `${x.name}, ${x.city}`, note: "", lat: x.lat, lon: x.lon, kind: "evenement" as const }))} />
      </div>
      {open && <Section id="chauffeurs" title={drivers.length > 1 ? "Vos chauffeurs." : "Votre chauffeur."} lead="Indépendants, vérifiés par Relais VTC. Chacun fixe ses tarifs.">
        <DriverList drivers={drivers} photos={drivers.map(() => null)} facts={facts} showCity />
        {cities.length > 0 && <ul className="mt-6 flex flex-wrap gap-x-7">{cities.map((c) => <li key={c.slug}><Link href={`/chauffeurs/${c.slug}`} className={btn.quiet}>VTC {c.name}<Chevron /></Link></li>)}</ul>}
      </Section>}
      <div className="mx-auto max-w-6xl px-5 pb-10"><LocalTravelAdvice advice={advice} links={[{href:"#lieux",label:"Comparer les lieux d’arrivée"},...(bookable ? [{href:"/reserver",label:"Préparer une réservation"}] : [{href:"#villes",label:"Explorer les villes"}]),{href:"#questions",label:"Questions locales"}]} /></div>
      <div className="mx-auto max-w-6xl px-5 pb-12"><ContextualTransferLinks title="Guides des aéroports les plus proches" links={departmentAirportLinks(code)}/></div>
      <Section id="lieux" title="Quelle arrivée choisir ?" lead={`Pour chaque lieu, la gare ${idf ? "de grandes lignes" : "principale"} et l’aéroport les plus proches, même hors du département. Distances à vol d’oiseau depuis le milieu de la commune.`} tone="gris">
        <table className="w-full text-left max-sm:block">
          <thead className="max-sm:sr-only"><tr className="border-y border-line text-sm text-muted"><th scope="col" className="py-2.5 font-normal">Lieu</th><th scope="col" className="py-2.5 font-normal">Gare la plus proche</th><th scope="col" className="py-2.5 font-normal">Aéroport le plus proche</th></tr></thead>
          <tbody className="max-sm:block max-sm:border-t max-sm:border-line">
            {access.map((s) => <tr key={s.name + s.city} className="border-b border-line align-top max-sm:grid max-sm:gap-1.5 max-sm:py-4">
              <th scope="row" className="font-medium sm:py-4 sm:pr-6"><span className="block text-lg leading-snug">{s.name}</span>{s.city !== name && <span className="block font-normal text-muted">{s.city}</span>}</th>
              <td className="sm:py-4 sm:pr-6"><span className="text-muted sm:hidden">Gare : </span>{s.station ? <>{s.station.name}<span className="text-muted">{s.station.km === 0 ? ", dans la commune" : `, ${s.station.km} km`}</span></> : <span className="text-muted">aucune à moins de 50 km</span>}</td>
              <td className="sm:py-4"><span className="text-muted sm:hidden">Aéroport : </span>{regionalAirportPath(s.airport.slug)?<Link href={regionalAirportPath(s.airport.slug)!} className="font-medium text-brand underline underline-offset-4">{s.airport.name}</Link>:s.airport.name}<span className="text-muted">, {s.airport.km} km</span></td>
            </tr>)}
          </tbody>
        </table>
      </Section>
      <Section id="villes" title="Ville par ville." lead="La population, la gare et l’aéroport les plus proches. Distances à vol d’oiseau.">
        <ul className="grid gap-x-14 border-t border-line sm:grid-cols-2">
          {citiesOf(code).map((c) => { const [st] = cityStations(c.slug), [air] = cityAirports(c.slug), text = <><span className="min-w-0 flex-1"><span className="block text-lg font-medium leading-snug">{c.name}</span><span className="block text-sm text-muted">{cityPopulation(c.slug).toLocaleString("fr-FR")} habitants. {st ? `Gare : ${st.name}, ${kmLabel(st.km)}` : "Aucune gare à moins de 30 km"}. {air!.name}, {kmLabel(air!.km)}.</span></span></>;
            return <li key={c.slug} className="border-b border-line">{hasCityPage(c.slug) || cities.some((x) => x.slug === c.slug) ? <Link href={cityPath(c.slug)} className="epure-ligne flex min-h-16 items-center gap-3 rounded-xl px-3 py-3">{text}<Chevron /></Link> : <div className="flex min-h-16 items-center gap-3 px-3 py-3">{text}</div>}</li>; })}
        </ul>
        {others.length > 0 && <p className="mt-8 max-w-3xl leading-relaxed text-muted">Autres communes les plus peuplées (INSEE) : {others.map(([town, people]) => `${town} (${people.toLocaleString("fr-FR")} habitants)`).join(", ")}.</p>}
      </Section>
      {trips.length > 0 && <Section id="trajets" title="Trajets expliqués." lead="Le lieu de prise en charge, la durée de route et les autres solutions."><TripLinks trips={trips} /></Section>}
      {events.length > 0 && <Section id="evenements" title={`Les rendez‑vous ${inName}.`} lead="Le jour précis quand il est publié, sinon la période habituelle. Vérifiez toujours auprès de l’organisateur."><EventList events={events} today={today} /></Section>}
      <Section id="questions" title="Vos questions." tone={events.length > 0 ? "gris" : "clair"}>
        <dl className="grid gap-x-14 gap-y-9 md:grid-cols-2">
          {faq.map((f) => <div key={f.question}><dt className="text-lg font-semibold tracking-tight">{f.question}</dt><dd className="mt-2 leading-relaxed text-muted">{f.answer}</dd></div>)}
        </dl>
        <div className="mt-16"><GuideLinks title="Taxi, Uber ou chauffeur privé ?" guides={choiceGuides(3)} /></div>
        <nav aria-label="Autour" className="mt-16 flex flex-wrap items-center gap-x-7 border-t border-line pt-6">
          <Link href={regionPath(region.slug)} className={btn.quiet}>{region.name}<Chevron /></Link>
          {near.map((o) => <Link key={o.code} href={departmentPath(o.slug)} className={btn.quiet}>{o.name}<Chevron /></Link>)}
          {!open && <Link href={DRIVER_HOME} className={btn.quiet}>Vous êtes chauffeur {inName} ?<Chevron /></Link>}
        </nav>
      </Section>
      <div className="mx-auto max-w-6xl px-5 pb-12"><LocalDataSources /></div>
    </main>
  );
}
