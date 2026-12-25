import { formatEuros, hubBySlug } from "@relais/shared";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCity } from "@/lib/directory";
import { photoUrl } from "@/lib/vehicles/photos";
import { publicOrigin } from "@/lib/seo";
import { NantesEmpty } from "../../nantes-empty";

// Lu à chaque demande : l'annuaire suit les validations et les retraits sans attendre.
export const dynamic = "force-dynamic";

type Params = Promise<{ ville: string; lieu: string }>;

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
  return {
    title: `VTC ${hub.name} — chauffeurs privés de ${city.name}`,
    description: `Réservez un chauffeur VTC indépendant de ${city.name} pour aller à ${hub.kind === "aeroport" ? "l'" : "la "}${hub.name.replace(/^(Aéroport|Gare) /, (m) => m.toLowerCase())} ou en revenir. Prix calculé en ligne avec la grille du chauffeur.`,
    alternates: { canonical: `/chauffeurs/${city.slug}/${hub.slug}` },
  };
}

export default async function HubPage({ params }: { params: Params }) {
  const r = await load(params);
  if (!r) {
    const { ville, lieu } = await params;
    const hub = hubBySlug(lieu);
    if (ville === "nantes" && hub?.citySlug === ville) return <NantesEmpty place={hub.name} />;
    notFound();
  }
  const { hub, city } = r;
  const origin = publicOrigin();
  const photos = await Promise.all(city.drivers.map((d) => photoUrl(d.photoKey).catch(() => null)));
  const isAirport = hub.kind === "aeroport";
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: `VTC ${hub.name}`,
    itemListElement: city.drivers.map((d, i) => ({
      "@type": "ListItem",
      position: i + 1,
      item: {
        "@type": "TaxiService", name: d.company, url: `${origin}/${d.slug}`,
        areaServed: [{ "@type": "City", name: city.name }, { "@type": isAirport ? "Airport" : "TrainStation", name: hub.name, geo: { "@type": "GeoCoordinates", latitude: hub.lat, longitude: hub.lon } }],
      },
    })),
  };
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-5 py-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <Link href={`/chauffeurs/${city.slug}`} className="min-h-11 content-center text-sm font-semibold text-brand">← Chauffeurs VTC à {city.name}</Link>
      <h1 className="font-display text-3xl font-bold">VTC {hub.name}</h1>
      <p className="text-muted">
        {isAirport
          ? "Pour un vol, réservez à l'avance : indiquez votre numéro de vol dans le message, votre chauffeur suit l'heure d'arrivée."
          : "Pour un train, réservez à l'avance et indiquez votre numéro de train dans le message."}{" "}
        Choisissez un chauffeur de {city.name} : son formulaire s&apos;ouvre avec {hub.name} déjà rempli, et le prix se calcule avec sa grille.
      </p>
      <ul className="flex flex-col gap-3">
        {city.drivers.map((d, i) => (
          <li key={d.slug} className="flex flex-col gap-3 rounded-2xl border border-line bg-raised p-4">
            <div className="flex items-center justify-between gap-3">
              {photos[i] && (
                // eslint-disable-next-line @next/next/no-img-element -- adresse signée de courte durée, seau privé
                <img src={photos[i]!} alt="" className="size-14 shrink-0 rounded-xl object-cover" />
              )}
              <span className="flex min-w-0 flex-col">
                <span className="truncate font-semibold">{d.company}</span>
                <span className="text-sm text-muted">{d.vehicle ?? "Véhicule à préciser"}</span>
              </span>
              <span className="flex flex-col items-end">
                <span className="text-xs text-muted">à partir de</span>
                <span className="font-semibold tabular-nums">{formatEuros(d.minimumCents)}</span>
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Link href={`/${d.slug}?vers=${hub.slug}`} className="flex min-h-11 items-center justify-center rounded-xl bg-brand px-3 text-center text-sm font-bold text-brand-ink">
                {isAirport ? "Aller à l'aéroport" : "Aller à la gare"}
              </Link>
              <Link href={`/${d.slug}?depuis=${hub.slug}`} className="flex min-h-11 items-center justify-center rounded-xl border border-line bg-surface px-3 text-center text-sm font-semibold">
                {isAirport ? "Partir de l'aéroport" : "Partir de la gare"}
              </Link>
            </div>
          </li>
        ))}
      </ul>
      <p className="text-xs text-muted">Le prix « à partir de » est le minimum de course fixé par chaque chauffeur ; le prix de votre trajet est calculé sur sa page.</p>
    </main>
  );
}
