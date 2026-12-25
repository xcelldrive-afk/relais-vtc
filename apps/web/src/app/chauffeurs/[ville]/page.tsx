import { formatEuros, hubsOfCity } from "@relais/shared";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCity } from "@/lib/directory";
import { photoUrl } from "@/lib/vehicles/photos";
import { publicOrigin } from "@/lib/seo";
import { NantesEmpty } from "../nantes-empty";

// Lu à chaque demande : l'annuaire suit les validations et les retraits sans attendre.
export const dynamic = "force-dynamic";

const CATEGORY: Record<string, string> = { berline: "Berline", van: "Van", premium: "Premium", electrique: "Électrique" };

export async function generateMetadata({ params }: { params: Promise<{ ville: string }> }): Promise<Metadata> {
  const city = await getCity((await params).ville);
  if (!city) return { title: "Ville introuvable", robots: { index: false } };
  return {
    title: `Chauffeur VTC à ${city.name} — réservation en ligne`,
    description: `${city.drivers.length} chauffeur${city.drivers.length > 1 ? "s" : ""} VTC indépendant${city.drivers.length > 1 ? "s" : ""} à ${city.name}, vérifié${city.drivers.length > 1 ? "s" : ""} par Relais VTC. Prix calculé en ligne, réservation directe.`,
    alternates: { canonical: `/chauffeurs/${city.slug}` },
  };
}

export default async function CityPage({ params }: { params: Promise<{ ville: string }> }) {
  const city = await getCity((await params).ville);
  if (!city) {
    if ((await params).ville === "nantes") return <NantesEmpty />;
    notFound();
  }
  const photos = await Promise.all(city.drivers.map((d) => photoUrl(d.photoKey).catch(() => null)));
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: `Chauffeurs VTC à ${city.name}`,
    itemListElement: city.drivers.map((d, i) => ({
      "@type": "ListItem",
      position: i + 1,
      item: { "@type": "TaxiService", name: d.company, url: `${publicOrigin()}/${d.slug}`, areaServed: city.name, provider: { "@type": "LocalBusiness", name: d.company } },
    })),
  };
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-5 py-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <Link href="/chauffeurs" className="min-h-11 content-center text-sm font-semibold text-brand">← Toutes les villes</Link>
      <h1 className="font-display text-3xl font-bold">Chauffeur VTC à {city.name}</h1>
      <p className="text-muted">
        Chauffeurs indépendants vérifiés par Relais VTC. Sur la page de chacun, vous calculez le prix de votre trajet avec sa grille et vous
        envoyez votre demande : il vous confirme la course.
      </p>
      <ul className="flex flex-col gap-2">
        {city.drivers.map((d, i) => (
          <li key={d.slug}>
            <Link href={`/${d.slug}`} className="flex items-center gap-4 rounded-2xl border border-line bg-raised p-4 hover:bg-sunken">
              {photos[i] && (
                // eslint-disable-next-line @next/next/no-img-element -- adresse signée de courte durée, seau privé
                <img src={photos[i]!} alt="" className="size-16 shrink-0 rounded-xl object-cover" />
              )}
              <span className="flex min-w-0 grow flex-col">
                <span className="truncate font-semibold">{d.company}</span>
                <span className="text-sm text-muted">
                  {[d.vehicle, d.category ? CATEGORY[d.category] ?? d.category : null, d.seats ? `${d.seats} places` : null].filter(Boolean).join(" · ") || "Véhicule à préciser"}
                </span>
              </span>
              <span className="flex flex-col items-end">
                <span className="text-xs text-muted">à partir de</span>
                <span className="font-semibold tabular-nums">{formatEuros(d.minimumCents)}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {hubsOfCity(city.slug).length > 0 && (
        <section aria-labelledby="lieux" className="flex flex-col gap-2">
          <h2 id="lieux" className="font-display text-lg font-bold">Aéroport et gare</h2>
          <ul className="flex flex-wrap gap-2">
            {hubsOfCity(city.slug).map((h) => (
              <li key={h.slug}>
                <Link href={`/chauffeurs/${city.slug}/${h.slug}`} className="flex min-h-11 items-center rounded-xl border border-line bg-raised px-3 text-sm font-semibold">
                  VTC {h.name}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <p className="text-xs text-muted">Le prix « à partir de » est le minimum de course fixé par chaque chauffeur ; le prix de votre trajet est calculé sur sa page.</p>
    </main>
  );
}
