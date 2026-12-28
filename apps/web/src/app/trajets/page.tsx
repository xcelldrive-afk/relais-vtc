import { WestRouteLinks } from "@/components/west-transfer-landing";
import { AirportInterestLinks } from "@/components/airport-interest-links";
import type { Metadata } from "next";
import Link from "next/link";
import { cityBySlug } from "@relais/shared";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { Chevron } from "@/components/icons";
import { SceneHero } from "@/components/scene-hero";
import { getDirectory, groupByCity } from "@/lib/directory";
import { isApproved } from "@/lib/local-content";
import { breadcrumbs, pageGraph, publicOrigin, publicPage, webPage } from "@/lib/seo";
import { tripPath, tripsByRegion, TRIPS_PATH } from "@/lib/trips";

export const dynamic = "force-dynamic";
const crumbs = [{ name: "France", path: "/" }, { name: "Trajets", path: TRIPS_PATH }], title = "Trajets en VTC : aéroports, gares et stations";
const served = async () => new Set(groupByCity(await getDirectory()).map((c) => c.slug));

export async function generateMetadata(): Promise<Metadata> {
  return publicPage({ title, path: TRIPS_PATH, approved: isApproved(TRIPS_PATH), description: "Aéroports de Paris, Lyon, Nice ou Nantes, gares TGV isolées, stations de ski, îles : temps de route, prise en charge et autres solutions, trajet par trajet." });
}

export default async function TripsPage() {
  const origin = publicOrigin(), open = await served();
  return (
    <main className="epure">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: pageGraph(origin, webPage(origin, { path: TRIPS_PATH, name: title, type: "CollectionPage" }), breadcrumbs(origin, crumbs)) }} />
      <Breadcrumbs items={crumbs} />
      <SceneHero compact title="Trajets" lead="Seulement ceux où une correspondance, un péage ou une gare mal placée change vraiment votre arrivée. Quand un chauffeur est réservable, c’est écrit sous le trajet." />
      <div className="mx-auto grid w-full max-w-4xl gap-12 px-5 pb-14 sm:gap-16">
        <section aria-labelledby="transferts"><h2 id="transferts" className="mb-4 text-2xl">Transferts aéroport et hôtels</h2><AirportInterestLinks /></section>
        <WestRouteLinks />
        {tripsByRegion().map(({ region, trips }) => (
          <section key={region.slug} aria-labelledby={region.slug}>
            <h2 id={region.slug} className="text-2xl">{region.name}</h2>
            <ul className="mt-4 divide-y divide-line border-y border-line">
              {trips.map((t) => (
                <li key={t.slug}><Link href={tripPath(t.slug)} prefetch={false} className="epure-ligne flex items-center gap-5 rounded-2xl px-3 py-5">
                  <span className="min-w-0 flex-1"><span className="block text-xl font-semibold tracking-tight">{t.title}</span>{open.has(t.city) && <span className="mt-1 block text-brand">{`Réservable au départ de ${cityBySlug(t.city)!.name}`}</span>}</span><Chevron />
                </Link></li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </main>
  );
}
