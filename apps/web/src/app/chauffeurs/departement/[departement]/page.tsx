import { departmentBySlug, regionOfDepartment, toParisLocal } from "@relais/shared";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EventList } from "@/components/event-list";
import { Chevron } from "@/components/icons";
import { DriverList } from "@/components/local-page";
import { RegionMap, type MapPlace } from "@/components/region-map";
import { SceneHero, Section } from "@/components/scene-hero";
import { btn } from "@/components/ui";
import { DEPARTMENT_CONTENT } from "@/lib/department-content";
import { DEPARTMENT_DATA } from "@/lib/department-data";
import { airportsNear, departmentAnswers, eventsIn, nearDepartments, ofPlace, prefectureOf, stationsOf } from "@/lib/department-view";
import { getDepartment } from "@/lib/directory";
import { publicFacts } from "@/lib/drivers/showcase";
import { isApproved } from "@/lib/local-content";
import { hasDates, IATA, regionPath } from "@/lib/region-content";
import { breadcrumbs, departmentPath, faqSchema, graph, organization, organizationId, publicOrigin, publicPage } from "@/lib/seo";
import { DRIVER_HOME } from "@/lib/site-space";
import { photoUrl } from "@/lib/vehicles/photos";

// Lu à chaque demande : l'annuaire suit les validations et les retraits sans attendre.
export const dynamic = "force-dynamic";

type Params = Promise<{ departement: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const d = departmentBySlug((await params).departement);
  if (!d) return { title: "Département introuvable", robots: { index: false } };
  const path = departmentPath(d.slug), pref = prefectureOf(d), towns = DEPARTMENT_DATA[d.code]!.towns.map(([n]) => n).filter((n) => n !== pref).slice(0, 2);
  return publicPage({
    title: `VTC ${d.name} (${d.code}) : gares, aéroports et villes`, path, approved: isApproved(path),
    description: d.code === "75"
      ? "VTC à Paris : toutes les grandes gares, Roissy et Orly, les grands événements. Chauffeurs réservables et prix affiché avant votre demande."
      : `VTC ${d.inName} : ${[pref, ...towns].join(", ")}. Gares, aéroports les plus proches, lieux à visiter et événements. Prix affiché avant votre demande.`,
  });
}

export default async function DepartmentPage({ params }: { params: Params }) {
  const department = departmentBySlug((await params).departement);
  if (!department) notFound();
  const { code, name, inName, slug } = department, region = regionOfDepartment(code)!, today = toParisLocal(new Date()).slice(0, 10);
  const found = await getDepartment(slug), drivers = found?.drivers ?? [], cities = found?.cities ?? [], open = drivers.length > 0;
  const { tip, sites } = DEPARTMENT_CONTENT[code]!, data = DEPARTMENT_DATA[code]!, pref = prefectureOf(department);
  const airports = airportsNear(code), stations = stationsOf(code), events = eventsIn(code, today), faq = departmentAnswers(department, drivers.length, today), near = nearDepartments(code);
  const [facts, photos] = await Promise.all([publicFacts(), Promise.all(drivers.map((x) => photoUrl(x.photoKey).catch(() => null)))]);
  const origin = publicOrigin(), path = departmentPath(slug);
  const book = (hub: string | undefined) => (open && hub ? { to: `/reserver?vers=${hub}`, from: `/reserver?depuis=${hub}` } : {});
  const airportPlaces: MapPlace[] = airports.map((h) => ({ id: h.slug, name: h.name, note: `${IATA[h.slug]}, à ${h.km} km ${ofPlace(pref)}, à vol d'oiseau`, lat: h.lat, lon: h.lon, kind: "aeroport", off: !h.inside, ...book(h.slug) }));
  const stationPlaces: MapPlace[] = stations.map((s) => ({ id: s.id, name: s.name, note: "", lat: s.lat, lon: s.lon, kind: "gare", ...book(s.hub?.slug) }));
  const area = { "@type": "AdministrativeArea", name, containedInPlace: { "@type": "AdministrativeArea", name: region.name } };
  const jsonLd = graph(
    organization(origin),
    breadcrumbs(origin, [{ name: "Accueil", path: "/" }, { name: `VTC ${region.name}`, path: regionPath(region.slug) }, { name: `VTC ${name}`, path }]),
    { "@type": "CollectionPage", name: `VTC ${name} (${code})`, url: `${origin}${path}`, inLanguage: "fr-FR", about: area, publisher: { "@id": organizationId(origin) } },
    { "@type": "ItemList", name: `Gares et aéroports pour ${inName.startsWith("à") ? name : `aller ${inName}`}`, numberOfItems: airports.length + stations.length,
      itemListElement: [
        ...airports.map((h) => ({ "@type": "Airport", name: h.name, iataCode: IATA[h.slug], geo: { "@type": "GeoCoordinates", latitude: h.lat, longitude: h.lon } })),
        ...stations.map((s) => ({ "@type": "TrainStation", name: s.name, geo: { "@type": "GeoCoordinates", latitude: s.lat, longitude: s.lon }, containedInPlace: area })),
      ].map((item, i) => ({ "@type": "ListItem", position: i + 1, item })) },
    ...(open ? [{ "@type": "ItemList", name: `Chauffeurs VTC ${inName}`, numberOfItems: drivers.length,
      itemListElement: drivers.map((x, i) => ({ "@type": "ListItem", position: i + 1, item: { "@type": "TaxiService", name: x.company, url: `${origin}/${x.slug}`, areaServed: { "@type": "AdministrativeArea", name }, provider: { "@type": "LocalBusiness", name: x.company } } })) }] : []),
    ...events.filter((x) => hasDates(x, today)).map((x) => ({ "@type": "Event", name: x.name, startDate: x.start, endDate: x.end, description: x.text, ...(x.url ? { url: x.url } : {}), location: { "@type": "Place", name: x.city, address: { "@type": "PostalAddress", addressLocality: x.city, addressRegion: region.name, addressCountry: "FR" } } })),
    faqSchema(faq),
  );
  return (
    <main className="epure">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
      <SceneHero title={<>VTC {name}</>} lead={tip}>
        <p className="inline-flex items-center gap-2.5 text-[0.9375rem] font-medium"><span aria-hidden="true" className={`size-2.5 rounded-full ${open ? "bg-brand" : "border-2 border-field"}`} />{open ? `${drivers.length} chauffeur${drivers.length > 1 ? "s" : ""} réservable${drivers.length > 1 ? "s" : ""} aujourd’hui` : "Aucun chauffeur réservable pour le moment"}</p>
        {open ? <Link href="/reserver" className={btn.primary + " min-h-13 px-8"}>Réserver</Link> : <Link href={regionPath(region.slug)} className={btn.secondary + " min-h-13 px-8"}>Voir la région {region.name}</Link>}
      </SceneHero>
      <div className="mx-auto max-w-6xl px-5 pb-20 pt-4 sm:pb-32">
        <RegionMap shape={data} sections={[...(stationPlaces.length ? [{ id: "gares", title: "Gares", places: stationPlaces }] : []), { id: "aeroports", title: airports.every((h) => h.inside) ? "Aéroports" : "Aéroports les plus proches", places: airportPlaces }]}
          events={events.map((x) => ({ id: x.name, name: `${x.name}, ${x.city}`, note: "", lat: x.lat, lon: x.lon, kind: "evenement" as const }))} />
      </div>
      {open && <Section id="chauffeurs" title={drivers.length > 1 ? "Vos chauffeurs." : "Votre chauffeur."} lead="Indépendants, vérifiés par Relais VTC. Chacun fixe ses tarifs.">
        <DriverList drivers={drivers} photos={photos} facts={facts} showCity />
        {cities.length > 0 && <ul className="mt-6 flex flex-wrap gap-x-7">{cities.map((c) => <li key={c.slug}><Link href={`/chauffeurs/${c.slug}`} className={btn.quiet}>VTC {c.name}<Chevron /></Link></li>)}</ul>}
      </Section>}
      <Section id="lieux" title="Où aller." lead={code === "75" ? "Quelques grands lieux parisiens où l’on se donne rendez-vous." : `Quelques lieux connus, puis les plus grandes villes ${inName}.`} tone="gris">
        <div className="grid gap-12 md:grid-cols-2 md:gap-14">
          <ul className="border-t border-line">{sites.map((s) => <li key={s.name + s.city} className="border-b border-line py-4"><h3 className="text-xl">{s.name}</h3>{s.city !== name && <p className="mt-0.5 text-muted">{s.city}</p>}</li>)}</ul>
          {data.towns.length > 1 && <table className="w-full self-start text-left">
            <caption className="sr-only">Les villes les plus peuplées {inName}, population INSEE</caption>
            <thead><tr className="border-y border-line text-sm text-muted"><th scope="col" className="py-2.5 font-normal">Ville</th><th scope="col" className="py-2.5 text-right font-normal">Habitants (INSEE)</th></tr></thead>
            <tbody>{data.towns.map(([town, people]) => <tr key={town} className="border-b border-line"><th scope="row" className="py-3.5 font-medium">{town}</th><td className="py-3.5 text-right tabular-nums text-muted">{people.toLocaleString("fr-FR")}</td></tr>)}</tbody>
          </table>}
        </div>
      </Section>
      {events.length > 0 && <Section id="evenements" title={`Les rendez‑vous ${inName}.`} lead="Le jour précis quand il est publié, sinon la période habituelle. Vérifiez toujours auprès de l’organisateur."><EventList events={events} today={today} /></Section>}
      <Section id="questions" title="Vos questions." tone={events.length > 0 ? "gris" : "clair"}>
        <dl className="grid gap-x-14 gap-y-9 md:grid-cols-2">
          {faq.map((f) => <div key={f.question}><dt className="text-lg font-semibold tracking-tight">{f.question}</dt><dd className="mt-2 leading-relaxed text-muted">{f.answer}</dd></div>)}
        </dl>
        <nav aria-label="Autour" className="mt-16 flex flex-wrap items-center gap-x-7 border-t border-line pt-6">
          <Link href={regionPath(region.slug)} className={btn.quiet}>VTC {region.name}<Chevron /></Link>
          {near.map((o) => <Link key={o.code} href={departmentPath(o.slug)} className={btn.quiet}>VTC {o.name}<Chevron /></Link>)}
          {!open && <Link href={DRIVER_HOME} className={btn.quiet}>Vous êtes chauffeur {inName} ?<Chevron /></Link>}
        </nav>
      </Section>
    </main>
  );
}
