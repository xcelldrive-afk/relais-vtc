/** Plan du site et robots.txt : adresses absolues, et seulement des pages que les moteurs ont le droit de retenir. */
import { DEPARTMENTS, hubsOfCity, REGIONS } from "@relais/shared";
import type { Metadata, MetadataRoute } from "next";
import { citySlug, groupByCity, type DirectoryEntry } from "@/lib/directory";
import { BUSINESS_PATH } from "@/lib/business-content";
import { isApproved, type Faq } from "@/lib/local-content";
import { PUBLISHER } from "@/lib/legal";
import { SHARE_IMAGE } from "@/film/plans";
import { regionPath } from "@/lib/region-content";
import { departmentPath, type Crumb } from "@/lib/seo-paths";
import { departmentIndexable, servedDepartments } from "@/lib/territory";
import { isDriverPilot } from "@/lib/pilot-config";
import { DRIVER_HOME } from "@/lib/site-space";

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

export { departmentPath, type Crumb } from "@/lib/seo-paths";

/** Réglages communs d'une page publique : adresse de référence, partage, indexation. Installée depuis une page client, l'appli ouvre l'espace client. */
export function publicPage(page: { title: string; description: string; path: string; /** Page locale relue et validée par XCELL. */ approved?: boolean; driver?: boolean; /** Titre déjà ajusté : ne rien ajouter. */ exact?: boolean }): Metadata {
  const live = isIndexable(process.env), open = live && page.approved !== false;
  return {
    title: page.exact ? { absolute: page.title } : page.title, description: page.description, alternates: { canonical: page.path },
    manifest: page.driver ? "/manifest.webmanifest" : "/manifest-passager.webmanifest",
    openGraph: { title: page.title, description: page.description, url: page.path, siteName: "Relais VTC", locale: "fr_FR", type: "website", images: [{ url: SHARE_IMAGE, alt: "Une berline de nuit, image de synthèse" }] },
    // Une page mise de côté garde ses liens : les moteurs continuent vers celles qui comptent.
    robots: { index: open, follow: live },
  };
}

export const breadcrumbs = (origin: string, items: Crumb[]) => ({
  "@type": "BreadcrumbList",
  itemListElement: items.map((x, i) => ({ "@type": "ListItem", position: i + 1, name: x.name, item: `${origin}${x.path}` })),
});

/** Seulement pour des questions visibles sur la page, avec les mêmes mots. */
export const faqSchema = (faq: Faq[]) => ({
  "@type": "FAQPage",
  mainEntity: faq.map((f) => ({ "@type": "Question", name: f.question, acceptedAnswer: { "@type": "Answer", text: f.answer } })),
});

/** Qui édite le site : mêmes nom, adresse et téléphone que les mentions légales. Une seule fiche, citée par les autres pages. */
export const organizationId = (origin: string) => `${origin}/#organisation`;
export const organization = (origin: string) => ({
  "@type": "Organization", "@id": organizationId(origin), name: "Relais VTC", legalName: PUBLISHER.name, url: `${origin}/`, logo: `${origin}/icon/512`,
  description: "Réservation de chauffeurs VTC indépendants, en France, région par région.",
  email: PUBLISHER.email, telephone: PUBLISHER.phones[0][1], vatID: PUBLISHER.vat, identifier: { "@type": "PropertyValue", propertyID: "SIREN", value: PUBLISHER.siren.replace(/ /g, "") },
  address: { "@type": "PostalAddress", streetAddress: "2 place Jean V, bureau 3", postalCode: "44100", addressLocality: "Nantes", addressCountry: "FR" },
  areaServed: { "@type": "Country", name: "France" },
});
export const website = (origin: string) => ({
  "@type": "WebSite", "@id": `${origin}/#site`, name: "Relais VTC", url: `${origin}/`, inLanguage: "fr-FR", publisher: { "@id": organizationId(origin) },
});

/** JSON-LD prêt à insérer : « < » neutralisé. */
/** Un chauffeur de l'annuaire. Pas de « LocalBusiness » : son adresse n'est pas publiée, le balisage serait incomplet. */
export const driverService = (origin: string, d: { company: string; slug: string }, areaServed: object | object[]) => ({
  "@type": "TaxiService", name: d.company, url: `${origin}/${d.slug}`, areaServed, provider: { "@type": "Organization", name: d.company },
});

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
    { url: `${o}${DRIVER_HOME}`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${o}/chauffeurs`, changeFrequency: "daily", priority: 0.9 },
  ];
  if (isApproved(BUSINESS_PATH)) fixed.push({ url: `${o}${BUSINESS_PATH}`, changeFrequency: "monthly", priority: 0.7 });
  for (const r of REGIONS) if (isApproved(regionPath(r.slug))) fixed.push({ url: `${o}${regionPath(r.slug)}`, changeFrequency: "weekly", priority: 0.8 });
  const served = servedDepartments(drivers), departments = DEPARTMENTS.filter((d) => isApproved(departmentPath(d.slug)) && departmentIndexable(d.code, served.has(d.code))).map((d) => ({ url: `${o}${departmentPath(d.slug)}`, changeFrequency: "weekly" as const, priority: 0.7 }));
  const cities = groupByCity(drivers).filter((c) => isApproved(`/chauffeurs/${c.slug}`)).flatMap((c) => [
    { url: `${o}/chauffeurs/${c.slug}`, changeFrequency: "daily" as const, priority: 0.8 },
    ...hubsOfCity(c.slug).map((h) => ({ url: `${o}/chauffeurs/${c.slug}/${h.slug}`, changeFrequency: "weekly" as const, priority: 0.7 })),
  ]);
  const pages = drivers
    .filter((d) => citySlug(d.city))
    .map((d) => ({ url: `${o}/${d.slug}`, lastModified: d.since, changeFrequency: "weekly" as const, priority: 0.7 }));
  return [...fixed, ...departments, ...cities, ...pages];
}
