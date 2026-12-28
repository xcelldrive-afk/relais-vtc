/**
 * Provenance d'une arrivée, réduite à une famille : « google », « chatgpt », « direct ». Rien d'autre n'est gardé :
 * ni adresse d'origine complète, ni mots recherchés, ni identifiant. Calcul fait dans le navigateur, sans cookie ni stockage.
 */
export const VISIT_SOURCES = ["google", "bing", "autre_moteur", "chatgpt", "perplexity", "claude", "copilot", "gemini", "reseaux", "autre_site", "direct", "inconnu"] as const;
export type VisitSource = (typeof VISIT_SOURCES)[number];
export const SOURCE_LABELS: Record<VisitSource, string> = {
  google: "Google", bing: "Bing", autre_moteur: "Autre moteur de recherche", chatgpt: "ChatGPT", perplexity: "Perplexity", claude: "Claude", copilot: "Copilot", gemini: "Gemini",
  reseaux: "Réseaux sociaux", autre_site: "Autre site", direct: "Accès direct", inconnu: "Non connue",
};
export const AI_SOURCES: ReadonlySet<VisitSource> = new Set(["chatgpt", "perplexity", "claude", "copilot", "gemini"]);
export const SEARCH_SOURCES: ReadonlySet<VisitSource> = new Set(["google", "bing", "autre_moteur"]);

const HOSTS: [RegExp, VisitSource][] = [
  [/(^|\.)gemini\.google\.com$/, "gemini"], [/(^|\.)copilot\.(microsoft\.)?com$/, "copilot"], [/(^|\.)(chatgpt\.com|chat\.openai\.com)$/, "chatgpt"],
  [/(^|\.)perplexity\.ai$/, "perplexity"], [/(^|\.)claude\.ai$/, "claude"],
  [/(^|\.)google\.[a-z.]{2,6}$/, "google"], [/(^|\.)bing\.com$/, "bing"], [/(^|\.)(duckduckgo\.com|qwant\.com|ecosia\.org|search\.yahoo\.com|search\.brave\.com|startpage\.com|lilo\.org)$/, "autre_moteur"],
  [/(^|\.)(facebook\.com|instagram\.com|linkedin\.com|lnkd\.in|t\.co|x\.com|tiktok\.com|youtube\.com|pinterest\.[a-z.]{2,6}|whatsapp\.com)$/, "reseaux"],
];
const hostOf = (url: string) => { try { return new URL(url).hostname.toLowerCase(); } catch { return ""; } };

/** `null` : la page vient du site lui-même, ce n'est pas une arrivée. */
export function visitSource(referrer: string, ownHost: string, utm: string | null = null): VisitSource | null {
  const host = hostOf(referrer), match = (h: string) => HOSTS.find(([r]) => r.test(h))?.[1];
  if (host && host === ownHost) return null;
  // Certains assistants signent leurs liens (utm_source=chatgpt.com) sans transmettre l'origine.
  const signed = utm ? match(utm.toLowerCase()) : undefined;
  if (signed && AI_SOURCES.has(signed)) return signed;
  return host ? match(host) ?? "autre_site" : "direct";
}

const PAGES = /^\/(|chauffeur|chauffeurs(\/[a-z0-9-]{1,60}){0,2}|guides(\/[a-z0-9-]{1,60})?|trajets(\/[a-z0-9-]{1,60})?|vtc-entreprise|partenaires|reserver)$/;
/** Pages publiques comptées. La page d'un chauffeur devient « /fiche-chauffeur » ; tout espace privé donne `null`. */
export function visitPage(path: string, privateSlugs: ReadonlySet<string>): string | null {
  const p = path.length > 1 ? path.replace(/\/+$/, "") : path;
  if (PAGES.test(p)) return p;
  const slug = /^\/([a-z0-9]+(?:-[a-z0-9]+)*)$/.exec(p)?.[1];
  return slug && !privateSlugs.has(slug) && !["installer-passager", "invitation"].includes(slug) ? "/fiche-chauffeur" : null;
}
