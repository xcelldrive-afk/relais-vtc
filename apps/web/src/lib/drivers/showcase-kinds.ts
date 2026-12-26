/** Ce qu'un chauffeur peut indiquer sur sa fiche publique ; mêmes valeurs que la migration 0106. */
export const SHOWCASE_GROUPS = [
  { key: "lang", title: "Langues parlées", ask: "Langues que tu parles avec un client", items: {
    "lang-fr": "Français", "lang-en": "Anglais", "lang-es": "Espagnol", "lang-de": "Allemand", "lang-it": "Italien", "lang-pt": "Portugais", "lang-nl": "Néerlandais", "lang-ar": "Arabe", "lang-zh": "Chinois", "lang-ru": "Russe", "lang-lsf": "Langue des signes" } },
  { key: "service", title: "Services", ask: "Courses que tu fais", items: {
    "service-gare-aeroport": "Gares et aéroports", "service-longue-distance": "Longue distance", "service-mise-a-disposition": "Mise à disposition à l’heure", "service-professionnel": "Déplacements professionnels", "service-mariage": "Mariages et cérémonies", "service-soiree": "Soirées et événements", "service-tourisme": "Visites et tourisme" } },
  { key: "pay", title: "Moyens de paiement", ask: "Paiements que tu acceptes", items: { "pay-carte": "Carte bancaire", "pay-especes": "Espèces", "pay-virement": "Virement", "pay-cheque": "Chèque" } },
  { key: "confort", title: "À bord", ask: "Dans ton véhicule", items: {
    "confort-climatisation": "Climatisation", "confort-chargeur": "Chargeur de téléphone", "confort-wifi": "Wi-Fi", "confort-eau": "Eau offerte", "confort-fauteuil-pliant": "Place pour un fauteuil roulant plié" } },
] as const;

const LABELS = new Map<string, string>(SHOWCASE_GROUPS.flatMap((g) => Object.entries(g.items)));
export const isFact = (v: unknown): v is string => typeof v === "string" && LABELS.has(v);
export const factLabel = (code: string) => LABELS.get(code) ?? "";

/** Rubriques remplies, dans l'ordre de la liste. */
export const showcaseSections = (facts: readonly string[]) =>
  SHOWCASE_GROUPS.map((g) => ({ key: g.key, title: g.title, labels: Object.entries(g.items).filter(([c]) => facts.includes(c)).map(([, l]) => l as string) })).filter((g) => g.labels.length > 0);

/** « Parle français et anglais » ; vide si le français seul est indiqué. */
export function spokenLine(facts: readonly string[]): string {
  const l = showcaseSections(facts).find((s) => s.key === "lang")?.labels.map((x) => x.toLowerCase()) ?? [];
  if (l.every((x) => x === "français")) return "";
  return `Parle ${l.length > 1 ? `${l.slice(0, -1).join(", ")} et ${l.at(-1)}` : l[0]}`;
}

/** Codes de langue lus par les moteurs. */
export const languageCodes = (facts: readonly string[]) => facts.filter((f) => f.startsWith("lang-")).map((f) => (f === "lang-lsf" ? "fsl" : f.slice(5)));
