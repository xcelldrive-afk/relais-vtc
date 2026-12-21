/** Plan du site et robots.txt : pages publiques seulement, adresses absolues. */
import { hubsOfCity } from "@relais/shared";
import type { MetadataRoute } from "next";
import { citySlug, groupByCity, type DirectoryEntry } from "@/lib/directory";

/** Adresse publique du site (production : NEXT_PUBLIC_SITE_URL). */
export function publicOrigin(): string {
  const url = process.env.NEXT_PUBLIC_SITE_URL || (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000");
  return url.replace(/\/+$/, "");
}

export function robotsRules(origin: string): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/espace", "/admin", "/api", "/devis", "/bienvenue", "/suivi", "/partenaire/", "/entreprises"] }],
    sitemap: `${origin.replace(/\/+$/, "")}/sitemap.xml`,
  };
}

export function sitemapEntries(origin: string, drivers: DirectoryEntry[]): MetadataRoute.Sitemap {
  const o = origin.replace(/\/+$/, "");
  const fixed: MetadataRoute.Sitemap = [
    { url: `${o}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${o}/simulateur`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${o}/chauffeurs`, changeFrequency: "daily", priority: 0.9 },
    { url: `${o}/mentions-legales`, changeFrequency: "yearly", priority: 0.1 },
    { url: `${o}/confidentialite`, changeFrequency: "yearly", priority: 0.1 },
  ];
  const cities = groupByCity(drivers).flatMap((c) => [
    { url: `${o}/chauffeurs/${c.slug}`, changeFrequency: "daily" as const, priority: 0.8 },
    ...hubsOfCity(c.slug).map((h) => ({ url: `${o}/chauffeurs/${c.slug}/${h.slug}`, changeFrequency: "weekly" as const, priority: 0.7 })),
  ]);
  const pages = drivers
    .filter((d) => citySlug(d.city))
    .map((d) => ({ url: `${o}/${d.slug}`, lastModified: d.since, changeFrequency: "weekly" as const, priority: 0.7 }));
  return [...fixed, ...cities, ...pages];
}
