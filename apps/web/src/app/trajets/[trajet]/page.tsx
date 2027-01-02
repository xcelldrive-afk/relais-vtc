import { regionalAirportPath } from "@/lib/regional-airport-content";
import { distinctInternalLinks } from "@/lib/internal-links";
import { WestRouteLinks } from "@/components/west-transfer-landing";
import { cityBySlug, departmentByCode, formatEuros, regionOfDepartment } from "@relais/shared";
import { ordersOpenIn } from "@/lib/orders/orders";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BookingStart } from "@/components/booking-start";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { GuideLinks } from "@/components/guide-links";
import { Facts, FaqList, RelatedLinks } from "@/components/local-page";
import { SceneHero } from "@/components/scene-hero";
import {journeyEndpoint} from "@/components/journey-ribbon";
import {Icon} from "@/components/icons";
import { Sources } from "@/components/sources";
import { TerritoryStatus } from "@/components/territory-status";
import { getCity } from "@/lib/directory";
import { cityGuide } from "@/lib/city-guides";
import { guidesFor } from "@/lib/guides";
import { isApproved } from "@/lib/local-content";
import { getTripPrice } from "@/lib/local-prices";
import { hasFullApp } from "@/lib/pilot-config";
import { roadDuration, roadKm } from "@/lib/road-format";
import { roadTimes } from "@/lib/road-times";
import { breadcrumbs, faqSchema, pageGraph, publicOrigin, publicPage, webPage } from "@/lib/seo";
import { fitDescription, fitTitle } from "@/lib/seo-paths";
import { cityCrumbs } from "@/lib/territory";
import { tripBySlug, tripDepartment, tripPath, tripPlaces, tripsFrom, TRIPS_PATH } from "@/lib/trips";
import { regionPath } from "@/lib/region-content";

// Lu à chaque demande : le prix et les chauffeurs suivent la réalité.
export const dynamic = "force-dynamic";
type Params = Promise<{ trajet: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const t = tripBySlug((await params).trajet);
  if (!t) return { title: "Trajet introuvable", robots: { index: false } };
  const open = !!(await getCity(t.city)), path = tripPath(t.slug);
  return publicPage({
    exact: true, path, approved: isApproved(path),
    title: open ? fitTitle(`VTC ${t.name} : prix et réservation`, `VTC ${t.name}`) : fitTitle(`${t.title} : durée et conseils`, t.title),
    description: open ? `${t.title} en VTC : temps de route, prix des chauffeurs avant votre demande, prise en charge, bagages et enfants.` : fitDescription(`${t.title} : temps de route, lieu de prise en charge et autres solutions.`, [t.lead.split(". ")[0]!.replace(/\.?$/, ".")], ""),
  });
}

export default async function TripPage({ params }: { params: Params }) {
  const t = tripBySlug((await params).trajet);
  if (!t) notFound();
  const { from, to } = tripPlaces(t), known = cityBySlug(t.city)!, city = await getCity(t.city), open = !!city, orders = !open && await ordersOpenIn(tripDepartment(t));
  const [price, [road]] = await Promise.all([getTripPrice(from, to, city?.drivers ?? []).catch(() => null), roadTimes([[t.from, t.to]])]);
  const origin = publicOrigin(), path = tripPath(t.slug), places = cityCrumbs(departmentByCode(known.department), known);
  // Une ville sans chauffeur n'a pas de page ouverte aux moteurs : le fil s'arrête alors au département.
  const crumbs = [...(open ? places : places.slice(0, -1)), { name: t.name, path }], cityPage = open || known.slug === "nantes" || !!cityGuide(known.slug);
  const region = regionOfDepartment(tripDepartment(t))!;
  const range = price && (price.minCents === price.maxCents ? formatEuros(price.minCents) : `de ${formatEuros(price.minCents)} à ${formatEuros(price.maxCents)}`);
  const jsonLd = pageGraph(origin, webPage(origin, { path, name: t.title, checked: t.checked, cites: t.sources.map((s) => s.url) }), breadcrumbs(origin, crumbs), faqSchema(t.faq));
  return (
    <main className="epure">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
      <Breadcrumbs items={crumbs} />
      <SceneHero compact title={t.title} lead={t.lead} journey={{from:journeyEndpoint(t.from),to:journeyEndpoint(t.to)}}>
        {!open && <TerritoryStatus drivers={0} orders={orders} />}
        {(open || orders) && <BookingStart from={from} to={to} city={open ? t.city : undefined} account={hasFullApp(process.env)} />}
      </SceneHero>
      <div className="mx-auto grid w-full max-w-4xl gap-12 px-5 pb-14 sm:gap-16">
        {(road || price) && <section aria-labelledby="chiffres" className="grid gap-4">
          <h2 id="chiffres" className="text-2xl">En chiffres</h2>
          <dl className="grid gap-y-6 border-y border-line py-6 sm:grid-cols-3">
            {road && <><div><dt className="flex items-center gap-2 text-sm text-muted"><Icon name="clock" className="size-5 text-brand"/>Temps de route</dt><dd className="mt-1 text-2xl font-semibold tracking-tight">{roadDuration(road.durationS)}</dd></div><div><dt className="flex items-center gap-2 text-sm text-muted"><Icon name="route" className="size-5 text-brand"/>Distance</dt><dd className="mt-1 text-2xl font-semibold tracking-tight">{roadKm(road.distanceM)}</dd></div></>}
            {range && <div><dt className="flex items-center gap-2 text-sm text-muted"><Icon name="wallet" className="size-5 text-brand"/>Prix en journée, toute la voiture</dt><dd className="mt-1 text-2xl font-semibold tracking-tight">{range}</dd></div>}
          </dl>
          <p className="text-sm text-muted">{road && "Durée calculée par l’IGN, hors circulation. "}{price ? `Prix TTC calculé avec les tarifs actuels de ${price.drivers > 1 ? `${price.drivers} chauffeurs` : "votre chauffeur"}, sans option.${price.surcharged ? " La nuit, le dimanche et les jours fériés peuvent être majorés." : ""} Celui affiché avant votre demande fait foi.` : orders ? "Le prix de votre trajet s’affiche dès que vous choisissez la date et l’heure." : "Aucun prix n’est affiché tant qu’aucun chauffeur vérifié ne fait ce trajet."}</p>
        </section>}
        <Facts title="Bien préparer ce trajet" facts={t.facts} />
        <FaqList faq={t.faq} />
        <GuideLinks guides={guidesFor(t.from.startsWith("aeroport") ? "avion" : "train")} />
        <RelatedLinks links={distinctInternalLinks([...([t.from,t.to].flatMap(slug=>{const href=regionalAirportPath(slug);return href?[{href,label:"Guide des transferts depuis cet aéroport"}]:[]})),...(cityPage ? [{ href: `/chauffeurs/${known.slug}`, label: open ? `Chauffeurs VTC à ${known.name}` : `Arriver à ${known.name}` }] : []), ...tripsFrom(region.departments).filter((o) => o.slug !== t.slug).slice(0, 5).map((o) => ({ href: tripPath(o.slug), label: o.title })), { href: regionPath(region.slug), label: region.name }, { href: TRIPS_PATH, label: "Tous les trajets" }],path)} />
        {t.city === "nantes" && t.from === "aeroport-nantes-atlantique" && <WestRouteLinks current={path}/>}
        <Sources sources={t.sources} checked={t.checked} />
      </div>
    </main>
  );
}
