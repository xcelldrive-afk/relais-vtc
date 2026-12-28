import type { Metadata } from "next";
import Link from "next/link";
import { cityBySlug } from "@relais/shared";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { Chevron } from "@/components/icons";
import { SceneHero } from "@/components/scene-hero";
import { getDirectory, groupByCity } from "@/lib/directory";
import { isApproved } from "@/lib/local-content";
import { breadcrumbs, pageGraph, publicOrigin, publicPage, webPage } from "@/lib/seo";
import { tripPath, TRIPS, TRIPS_PATH } from "@/lib/trips";

export const dynamic = "force-dynamic";
const crumbs = [{ name: "France", path: "/" }, { name: "Trajets", path: TRIPS_PATH }], title = "Trajets en VTC dans le Grand Ouest";
const served = async () => new Set(groupByCity(await getDirectory()).map((c) => c.slug));

export async function generateMetadata(): Promise<Metadata> {
  const open = await served();
  return publicPage({ title, path: TRIPS_PATH, approved: isApproved(TRIPS_PATH) && TRIPS.some((t) => open.has(t.city)), description: "Aéroport de Nantes, La Baule, Saint-Nazaire, Puy du Fou, île de Ré : temps de route, prise en charge et réservation d'un chauffeur VTC quand il y en a un." });
}

export default async function TripsPage() {
  const origin = publicOrigin(), open = await served();
  return (
    <main className="epure">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: pageGraph(origin, webPage(origin, { path: TRIPS_PATH, name: title, type: "CollectionPage" }), breadcrumbs(origin, crumbs)) }} />
      <Breadcrumbs items={crumbs} />
      <SceneHero compact title="Trajets" lead="Une liste courte : seulement les trajets où une correspondance, un péage ou une gare mal placée change vraiment votre arrivée." />
      <ul className="mx-auto w-full max-w-4xl divide-y divide-line border-y border-line px-5 pb-0">
        {TRIPS.map((t) => (
          <li key={t.slug}><Link href={tripPath(t.slug)} className="epure-ligne flex items-center gap-5 rounded-2xl px-3 py-6">
            <span className="min-w-0 flex-1"><span className="block text-xl font-semibold tracking-tight">{t.title}</span><span className="mt-1 block text-muted">{open.has(t.city) ? `Réservable au départ de ${cityBySlug(t.city)!.name}` : "Guide du trajet, réservation pas encore ouverte"}</span></span><Chevron />
          </Link></li>
        ))}
      </ul>
    </main>
  );
}
