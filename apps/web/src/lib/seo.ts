/** Plan du site et robots.txt : pages publiques seulement, adresses absolues. */
import { hubsOfCity } from "@relais/shared";
import type { Metadata, MetadataRoute } from "next";
import { citySlug, groupByCity, groupByDepartment, type DirectoryEntry } from "@/lib/directory";
import { BUSINESS_PATH } from "@/lib/business-content";
import { isApproved, type Faq } from "@/lib/local-content";
import { isDriverPilot } from "@/lib/pilot-config";

/** Adresse publique du site (production : NEXT_PUBLIC_SITE_URL). */
export function publicOrigin(): string {
  const url = process.env.NEXT_PUBLIC_SITE_URL || (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000");
  return url.replace(/\/+$/, "");
}

/**
 * Google et les moteurs IA ne lisent les pages publiques que si trois conditions sont réunies : production, adresse définitive,
 * et RELAIS_INDEXATION=1 posé à la main le jour de l'ouverture. Toute autre version (pilote, aperçu) reste invisible.
 */
export function isIndexable(env: Record<string, string | undefined>): boolean {
  return env.VERCEL_ENV === "production" && !isDriverPilot(env) && env.RELAIS_INDEXATION === "1"
    && /^https:\/\/(?!.*\.vercel\.app)[a-z0-9.-]+\.[a-z]{2,}\/?$/.test(env.NEXT_PUBLIC_SITE_URL ?? "");
}

export const departmentPath = (slug: string) => `/chauffeurs/departement/${slug}`;

/** Réglages communs d'une page publique : adresse de référence, partage, indexation. */
export function publicPage(page: { title: string; description: string; path: string; /** Page locale relue et validée par XCELL. */ approved?: boolean }): Metadata {
  const open = isIndexable(process.env) && page.approved !== false;
  return {
    title: page.title, description: page.description, alternates: { canonical: page.path },
    openGraph: { title: page.title, description: page.description, url: page.path, siteName: "Relais VTC", locale: "fr_FR", type: "website" },
    robots: { index: open, follow: open },
  };
}

export const breadcrumbs = (origin: string, items: { name: string; path: string }[]) => ({
  "@type": "BreadcrumbList",
  itemListElement: items.map((x, i) => ({ "@type": "ListItem", position: i + 1, name: x.name, item: `${origin}${x.path}` })),
});

/** Seulement pour des questions visibles sur la page, avec les mêmes mots. */
export const faqSchema = (faq: Faq[]) => ({
  "@type": "FAQPage",
  mainEntity: faq.map((f) => ({ "@type": "Question", name: f.question, acceptedAnswer: { "@type": "Answer", text: f.answer } })),
});

/** JSON-LD prêt à insérer : « < » neutralisé. */
export const graph = (...nodes: object[]) => JSON.stringify({ "@context": "https://schema.org", "@graph": nodes }).replace(/</g, "\\u003c");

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
    { url: `${o}/professionnels`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${o}/mentions-legales`, changeFrequency: "yearly", priority: 0.1 },
    { url: `${o}/cgu`, changeFrequency: "yearly", priority: 0.1 },
    { url: `${o}/confidentialite`, changeFrequency: "yearly", priority: 0.1 },
  ];
  if (isApproved(BUSINESS_PATH)) fixed.push({ url: `${o}${BUSINESS_PATH}`, changeFrequency: "monthly", priority: 0.7 });
  const departments = groupByDepartment(drivers)
    .filter((d) => isApproved(departmentPath(d.department.slug)))
    .map((d) => ({ url: `${o}${departmentPath(d.department.slug)}`, changeFrequency: "weekly" as const, priority: 0.8 }));
  const cities = groupByCity(drivers).filter((c) => isApproved(`/chauffeurs/${c.slug}`)).flatMap((c) => [
    { url: `${o}/chauffeurs/${c.slug}`, changeFrequency: "daily" as const, priority: 0.8 },
    ...hubsOfCity(c.slug).map((h) => ({ url: `${o}/chauffeurs/${c.slug}/${h.slug}`, changeFrequency: "weekly" as const, priority: 0.7 })),
  ]);
  const pages = drivers
    .filter((d) => citySlug(d.city))
    .map((d) => ({ url: `${o}/${d.slug}`, lastModified: d.since, changeFrequency: "weekly" as const, priority: 0.7 }));
  return [...fixed, ...departments, ...cities, ...pages];
}
