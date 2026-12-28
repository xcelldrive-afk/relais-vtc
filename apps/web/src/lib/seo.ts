import { TRANSFER_LANGUAGE_PATHS } from "@/lib/transfer-languages";
import { TRANSFER_PATHS } from "@/lib/airport-transfers";
/** Plan du site et robots.txt : adresses absolues, et seulement des pages que les moteurs ont le droit de retenir. */
import { REGIONAL_AIRPORT_PATHS } from "@/lib/regional-airport-content";
import { WEST_TRANSFER_PATHS } from "@/lib/west-transfer-content";
import { DEPARTMENTS, hubsOfCity, REGIONS } from "@relais/shared";
import type { Metadata, MetadataRoute } from "next";
import { citySlug, groupByCity, type DirectoryEntry } from "@/lib/directory";
import { BUSINESS_PATH } from "@/lib/business-content";
import { isApproved, type Faq } from "@/lib/local-content";
import { PUBLISHER } from "@/lib/legal";
import partage from "@/images/partage.jpg";
import { regionPath } from "@/lib/region-content";
import { departmentPath, type Crumb } from "@/lib/seo-paths";
import { departmentIndexable, servedDepartments } from "@/lib/territory";
import { CITY_PROFILES } from "@/lib/city-profiles";
import { GUIDES, GUIDES_PATH, guidePath } from "@/lib/guides";
import { TRIPS, TRIPS_PATH, tripPath } from "@/lib/trips";
import { isDriverPilot } from "@/lib/pilot-config";
import { DRIVER_HOME } from "@/lib/site-space";

/** Image des liens partagés : en JPEG, lu par toutes les messageries. Vitest rend une adresse, Next un objet. */
const SHARE_IMAGE = typeof partage === "string" ? partage : partage.src;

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
    openGraph: { title: page.title, description: page.description, url: page.path, siteName: "Relais VTC", locale: "fr_FR", type: "website", images: [{ url: SHARE_IMAGE, alt: "Relais VTC : la carte des gares et des aéroports de France" }] },
    // Une page mise de côté garde ses liens : les moteurs continuent vers celles qui comptent.
    robots: { index: open, follow: live },
  };
}

/** Même identifiant partout pour une même page : les moteurs relient la page, son fil et son éditeur. */
export const pageId = (origin: string, path: string) => `${origin}${path}#page`;
const trailId = (origin: string, path: string) => `${origin}${path}#fil`;

export const breadcrumbs = (origin: string, items: Crumb[]) => ({
  "@type": "BreadcrumbList", "@id": trailId(origin, items.at(-1)?.path ?? "/"),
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
  description: "Réservation de chauffeurs privés (VTC indépendants) en France, région par région.",
  email: PUBLISHER.email, telephone: PUBLISHER.phones[0][1], vatID: PUBLISHER.vat, identifier: { "@type": "PropertyValue", propertyID: "SIREN", value: PUBLISHER.siren.replace(/ /g, "") },
  address: { "@type": "PostalAddress", streetAddress: "2 place Jean V, bureau 3", postalCode: "44100", addressLocality: "Nantes", addressCountry: "FR" },
  areaServed: { "@type": "Country", name: "France" },
});
export const website = (origin: string) => ({
  "@type": "WebSite", "@id": `${origin}/#site`, name: "Relais VTC", url: `${origin}/`, inLanguage: "fr-FR", publisher: { "@id": organizationId(origin) },
});

/** La page elle-même. `checked` : date de relecture affichée sur la page, jamais une date de génération. `cites` : les sources visibles. */
export const webPage = (origin: string, page: { path: string; name: string; type?: "WebPage" | "CollectionPage"; description?: string; about?: object; checked?: string; published?: string; cites?: string[]; trail?: boolean }) => ({
  "@type": page.type ?? "WebPage", "@id": pageId(origin, page.path), url: `${origin}${page.path}`, name: page.name, inLanguage: "fr-FR",
  isPartOf: { "@id": `${origin}/#site` }, publisher: { "@id": organizationId(origin) },
  ...(page.trail === false ? {} : { breadcrumb: { "@id": trailId(origin, page.path) } }),
  ...(page.description ? { description: page.description } : {}), ...(page.about ? { about: page.about } : {}),
  ...(page.published ? { datePublished: page.published } : {}), ...(page.checked ? { dateModified: page.checked } : {}),
  ...(page.cites?.length ? { citation: page.cites } : {}),
});

/** Le service rendu par le site. La zone est celle des chauffeurs réservables aujourd'hui, ou rien : pas de couverture nationale annoncée sans offre. */
export const bookingService = (origin: string, served: string[]) => ({
  "@type": "Service", "@id": `${origin}/#reservation`, name: "Réservation de VTC", serviceType: "Transport avec chauffeur privé (VTC), sur réservation", url: `${origin}/`, provider: { "@id": organizationId(origin) },
  ...(served.length ? { areaServed: served.map((name) => ({ "@type": "AdministrativeArea", name })) } : {}),
});

/** Un chauffeur de l'annuaire. Pas de « LocalBusiness » : son adresse n'est pas publiée, le balisage serait incomplet. */
export const driverService = (origin: string, d: { company: string; slug: string }, areaServed: object | object[]) => ({
  "@type": "TaxiService", name: d.company, url: `${origin}/${d.slug}`, areaServed, provider: { "@type": "Organization", name: d.company },
});

/** JSON-LD prêt à insérer : « < » neutralisé. */
export const graph = (...nodes: object[]) => JSON.stringify({ "@context": "https://schema.org", "@graph": nodes }).replace(/</g, "\\u003c");
/** Une page publique complète : l'éditeur et le site d'abord, puis ce qui lui est propre. */
export const pageGraph = (origin: string, ...nodes: object[]) => graph(organization(origin), website(origin), ...nodes);

export function robotsRules(origin: string): MetadataRoute.Robots {
  return {
    // OAI-SearchBot (recherche de ChatGPT) est nommé pour que l'accès soit explicite. Mêmes interdits pour tous : autoriser une lecture n'est pas garantir une citation.
    rules: [{ userAgent: ["*", "OAI-SearchBot"], allow: "/", disallow: ["/espace", "/admin", "/api", "/devis", "/bienvenue", "/suivi", "/partenaire/", "/entreprises"] }],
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
  if (isApproved(GUIDES_PATH)) for (const g of [null, ...GUIDES]) fixed.push({ url: `${o}${g ? guidePath(g.slug) : GUIDES_PATH}`, changeFrequency: "monthly", priority: 0.6, ...(g ? { lastModified: g.checked } : {}) });
  if (isApproved(BUSINESS_PATH)) fixed.push({ url: `${o}${BUSINESS_PATH}`, changeFrequency: "monthly", priority: 0.7 });
  for (const r of REGIONS) if (isApproved(regionPath(r.slug))) fixed.push({ url: `${o}${regionPath(r.slug)}`, changeFrequency: "weekly", priority: 0.8 });
  const served = servedDepartments(drivers), departments = DEPARTMENTS.filter((d) => isApproved(departmentPath(d.slug)) && departmentIndexable(d.code, served.has(d.code))).map((d) => ({ url: `${o}${departmentPath(d.slug)}`, changeFrequency: "weekly" as const, priority: 0.7 }));
  const cities = groupByCity(drivers).filter((c) => isApproved(`/chauffeurs/${c.slug}`)).flatMap((c) => [
    { url: `${o}/chauffeurs/${c.slug}`, changeFrequency: "daily" as const, priority: 0.8 },
    ...hubsOfCity(c.slug).map((h) => ({ url: `${o}/chauffeurs/${c.slug}/${h.slug}`, changeFrequency: "weekly" as const, priority: 0.7 })),
  ]);
  // Grandes villes sans chauffeur : proposées aussi, avec leur contenu propre (demande du 28/12/2026).
  const listed = new Set(cities.map((c) => c.url));
  const guides = Object.keys(CITY_PROFILES).map((slug) => `${o}/chauffeurs/${slug}`).filter((url) => !listed.has(url)).map((url) => ({ url, changeFrequency: "weekly" as const, priority: 0.7 }));
  // Guides de trajet : proposés aussi sans chauffeur (décision du 28/12/2026). La page dit alors qu'on ne peut pas encore y réserver.
  const trips = TRIPS.filter((t) => isApproved(tripPath(t.slug))).map((t) => ({ url: `${o}${tripPath(t.slug)}`, lastModified: t.checked, changeFrequency: "weekly" as const, priority: 0.7 }));
  for (const path of [...TRANSFER_PATHS,...WEST_TRANSFER_PATHS,...REGIONAL_AIRPORT_PATHS]) if (isApproved(path)) fixed.push({ url: `${o}${path}`, lastModified: "2026-12-28", changeFrequency: "weekly", priority: 0.8 });
  for (const path of [TRANSFER_LANGUAGE_PATHS.en,TRANSFER_LANGUAGE_PATHS.es]) if (isApproved(path)) fixed.push({url:`${o}${path}`,lastModified:"2026-12-28",changeFrequency:"weekly",priority:0.8});
  if (trips.length) fixed.push({ url: `${o}${TRIPS_PATH}`, changeFrequency: "weekly", priority: 0.6 });
  const pages = drivers
    .filter((d) => citySlug(d.city))
    .map((d) => ({ url: `${o}/${d.slug}`, lastModified: d.since, changeFrequency: "weekly" as const, priority: 0.7 }));
  return [...fixed, ...departments, ...cities, ...guides, ...trips, ...pages];
}
