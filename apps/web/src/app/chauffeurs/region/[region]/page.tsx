import { regionBySlug, toParisLocal } from "@relais/shared";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EventList } from "@/components/event-list";
import { Chevron } from "@/components/icons";
import { DriverList } from "@/components/local-page";
import { RegionMap, type MapPlace } from "@/components/region-map";
import { SceneHero, Section } from "@/components/scene-hero";
import { btn } from "@/components/ui";
import { driversOfRegion, getDirectory, groupByDepartment } from "@/lib/directory";
import { neighbours } from "@/lib/france-map-neighbours";
import { publicFacts } from "@/lib/drivers/showcase";
import { isApproved } from "@/lib/local-content";
import { eventsOf, hasDates, IATA, regionFaq, regionHubs, regionPath, TIPS, type RegionHub } from "@/lib/region-content";
import { breadcrumbs, departmentPath, faqSchema, graph, organization, organizationId, publicOrigin, publicPage } from "@/lib/seo";
import { DRIVER_HOME } from "@/lib/site-space";
import { photoUrl } from "@/lib/vehicles/photos";

// Lu à chaque demande : la page suit les validations de chauffeurs et le calendrier.
export const dynamic = "force-dynamic";
type Params = Promise<{ region: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const r = regionBySlug((await params).region);
  if (!r) return { title: "Région introuvable", robots: { index: false } };
  const { airports, stations } = regionHubs(r), path = regionPath(r.slug);
  return publicPage({
    title: `VTC ${r.name} : aéroports, gares et événements`, path, approved: isApproved(path),
    description: `VTC ${r.inName} : ${airports.length} aéroport${airports.length > 1 ? "s" : ""}, ${stations.length} gare${stations.length > 1 ? "s" : ""}, les grands événements et leurs dates. Chauffeurs réservables et prix affiché avant votre demande.`,
  });
}

export default async function RegionPage({ params }: { params: Params }) {
  const r = regionBySlug((await params).region);
  if (!r) notFound();
  const today = toParisLocal(new Date()).slice(0, 10), drivers = driversOfRegion(await getDirectory(), r), open = drivers.length > 0;
  const { airports, stations } = regionHubs(r), events = eventsOf(r.slug, today), faq = regionFaq(r, drivers.length, today);
  const [facts, photos] = await Promise.all([publicFacts(), Promise.all(drivers.map((d) => photoUrl(d.photoKey).catch(() => null)))]);
  const departments = groupByDepartment(drivers).filter((d) => r.departments.includes(d.department.code));
  const origin = publicOrigin(), path = regionPath(r.slug);
  const place = (h: RegionHub): MapPlace => ({ id: h.slug, name: h.name, note: h.note, lat: h.lat, lon: h.lon, kind: h.kind, ...(open ? { to: `/reserver?vers=${h.slug}`, from: `/reserver?depuis=${h.slug}` } : {}) });
  const jsonLd = graph(
    organization(origin),
    breadcrumbs(origin, [{ name: "Accueil", path: "/" }, { name: `VTC ${r.name}`, path }]),
    { "@type": "CollectionPage", name: `VTC ${r.name}`, url: `${origin}${path}`, inLanguage: "fr-FR", about: { "@type": "AdministrativeArea", name: r.name }, publisher: { "@id": organizationId(origin) } },
    { "@type": "ItemList", name: `Aéroports et gares ${r.inName}`, numberOfItems: airports.length + stations.length,
      itemListElement: [...airports, ...stations].map((h, i) => ({ "@type": "ListItem", position: i + 1, item: { "@type": h.kind === "aeroport" ? "Airport" : "TrainStation", name: h.name, ...(IATA[h.slug] ? { iataCode: IATA[h.slug] } : {}), geo: { "@type": "GeoCoordinates", latitude: h.lat, longitude: h.lon }, address: { "@type": "PostalAddress", addressLocality: h.cityName, addressRegion: r.name, addressCountry: "FR" } } })) },
    // Seulement les événements dont les dates sont publiées et à venir.
    ...events.filter((x) => hasDates(x, today)).map((x) => ({ "@type": "Event", name: x.name, startDate: x.start, endDate: x.end, description: x.text, ...(x.url ? { url: x.url } : {}), location: { "@type": "Place", name: x.city, address: { "@type": "PostalAddress", addressLocality: x.city, addressRegion: r.name, addressCountry: "FR" } } })),
    faqSchema(faq),
  );
  const others = neighbours(r);
  return (
    <main className="epure">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
      <SceneHero title={<>VTC {r.name}</>} lead={TIPS[r.slug]!}>
        <p className="inline-flex items-center gap-2.5 text-[0.9375rem] font-medium"><span aria-hidden="true" className={`size-2.5 rounded-full ${open ? "bg-brand" : "border-2 border-field"}`} />{open ? `${drivers.length} chauffeur${drivers.length > 1 ? "s" : ""} réservable${drivers.length > 1 ? "s" : ""} aujourd’hui` : "Aucun chauffeur réservable pour le moment"}</p>
        {open ? <Link href="/reserver" className={btn.primary + " min-h-13 rounded-full px-8"}>Réserver</Link> : <Link href="/#regions" className={btn.secondary + " min-h-13 rounded-full px-8"}>Voir les autres régions</Link>}
      </SceneHero>
      <div className="mx-auto max-w-6xl px-5 pb-20 pt-4 sm:pb-32">
        <RegionMap code={r.code} sections={[{ id: "aeroports", title: "Aéroports", places: airports.map(place) }, { id: "gares", title: "Gares", places: stations.map(place) }]}
          events={events.map((x) => ({ id: x.name, name: `${x.name}, ${x.city}`, note: "", lat: x.lat, lon: x.lon, kind: "evenement" as const }))} />
      </div>
      {open && <Section id="chauffeurs" title={drivers.length > 1 ? "Vos chauffeurs." : "Votre chauffeur."} lead="Indépendants, vérifiés par Relais VTC. Chacun fixe ses tarifs.">
        <DriverList drivers={drivers} photos={photos} facts={facts} showCity />
        {departments.length > 0 && <ul className="mt-6 flex flex-wrap gap-x-7">{departments.flatMap((d) => [{ href: d.department.code === "75" ? "/chauffeurs/paris" : departmentPath(d.department.slug), label: `VTC ${d.department.name}` }, ...d.cities.filter((c) => d.department.code !== "75" || c.slug !== "paris").map((c) => ({ href: `/chauffeurs/${c.slug}`, label: `VTC ${c.name}` }))]).map((l) => <li key={l.href}><Link href={l.href} className={btn.quiet}>{l.label}<Chevron /></Link></li>)}</ul>}
      </Section>}
      <Section id="evenements" title={`Les rendez‑vous ${r.inName}.`} lead="Le jour précis quand il est publié, sinon la période habituelle. Vérifiez toujours auprès de l’organisateur." tone="gris"><EventList events={events} today={today} /></Section>
      <Section id="questions" title="Vos questions.">
        <dl className="grid gap-x-14 gap-y-9 md:grid-cols-2">
          {faq.map((f) => <div key={f.question}><dt className="text-lg font-semibold tracking-tight">{f.question}</dt><dd className="mt-2 leading-relaxed text-muted">{f.answer}</dd></div>)}
        </dl>
        <nav aria-label="Régions voisines" className="mt-16 flex flex-wrap items-center gap-x-7 border-t border-line pt-6">
          {others.map((o) => <Link key={o.slug} href={regionPath(o.slug)} className={btn.quiet}>VTC {o.name}<Chevron /></Link>)}
          {!open && <Link href={DRIVER_HOME} className={btn.quiet}>Vous êtes chauffeur {r.inName} ?<Chevron /></Link>}
        </nav>
      </Section>
    </main>
  );
}
