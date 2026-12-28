/** Page d'un département : aéroports proches, gares, événements et réponses, à partir de données vérifiables. */
import { crowKm, departmentByCode, DEPARTMENTS, hubDepartment, TRANSPORT_HUBS, CITIES, type Department, type Hub } from "@relais/shared";
import { DEPARTMENT_CONTENT } from "./department-content";
import { DEPARTMENT_DATA, EVENT_DEPARTMENT } from "./department-data";
import type { Faq } from "./local-content";
import { EVENTS, eventWhen, hasDates, IATA, upcoming, type RegionEvent } from "./region-content";

const VOWEL = /^[aeiouyàâéèêëîïôöûüœ]/i;
/** « du Mans », « des Sables-d'Olonne », « d'Auch », « de Nantes ». */
export const ofPlace = (n: string) => (/^Le /.test(n) ? `du ${n.slice(3)}` : /^Les /.test(n) ? `des ${n.slice(4)}` : VOWEL.test(n) ? `d'${n}` : `de ${n}`);
const join = (l: string[]) => (l.length > 1 ? `${l.slice(0, -1).join(", ")} et ${l.at(-1)}` : l[0] ?? "");
const lower = (h: Hub) => h.name.replace(/^(Aéroport|Gare)/, (m) => m.toLowerCase());

/** La préfecture est la première ville de chaque département. */
export const prefectureOf = (d: Department): string => CITIES.find((c) => c.department === d.code)!.name;

export type NearAirport = Hub & { km: number; inside: boolean };
/** Ceux du département, puis les plus proches de la préfecture : trois en tout, sauf si le département en compte plus. */
export function airportsNear(code: string): NearAirport[] {
  const [lat, lon] = DEPARTMENT_DATA[code]!.at;
  const all = TRANSPORT_HUBS.filter((h) => h.kind === "aeroport").map((h) => ({ ...h, km: crowKm({ lat, lon }, h), inside: hubDepartment(h) === code })).sort((a, b) => a.km - b.km);
  const inside = all.filter((h) => h.inside);
  return [...inside, ...all.filter((h) => !h.inside)].slice(0, Math.max(3, inside.length)).sort((a, b) => a.km - b.km);
}

export type Station = { id: string; name: string; lat: number; lon: number; /** Lieu connu du formulaire de réservation. */ hub: Hub | null };
export const stationsOf = (code: string): Station[] => DEPARTMENT_DATA[code]!.stations.map(([name, lat, lon], i) => ({
  id: `gare-${i + 1}`, name, lat, lon, hub: TRANSPORT_HUBS.find((h) => h.kind === "gare" && crowKm(h, { lat, lon }) < 1) ?? null,
}));

export const eventsIn = (code: string, today: string): RegionEvent[] => upcoming(EVENTS.filter((x) => EVENT_DEPARTMENT[x.name] === code), today);
export const nearDepartments = (code: string): Department[] => DEPARTMENT_DATA[code]!.near.map((c) => departmentByCode(c)!).slice(0, 6);

const bookable = (d: Department, drivers: number) => drivers > 0
  ? `Oui : ${drivers > 1 ? `${drivers} chauffeurs y sont réservables` : "un chauffeur y est réservable"} aujourd'hui. Vous voyez le prix avant d'envoyer votre demande, puis le chauffeur confirme.`
  : "Pas encore : aucun chauffeur n'y est réservable aujourd'hui. Cette page change dès qu'un chauffeur vérifié s'y installe.";

export function departmentAnswers(d: Department, drivers: number, today: string): Faq[] {
  const { tip, sites } = DEPARTMENT_CONTENT[d.code]!, near = airportsNear(d.code), pref = prefectureOf(d), stations = stationsOf(d.code), event = eventsIn(d.code, today)[0];
  const [first, ...rest] = near as [NearAirport, ...NearAirport[]];
  return [
    { question: `Quel est l'aéroport le plus proche ${ofPlace(pref)} ?`, answer: `Parmi les principaux aéroports français, c'est l'${lower(first)} (${IATA[first.slug]}), à ${first.km} km à vol d'oiseau. Viennent ensuite ${join(rest.map((h) => `l'${lower(h)} (${h.km} km)`))}. La distance par la route est plus longue.` },
    { question: `Quelles sont les principales gares ${d.inName} ?`, answer: stations.length > 0 ? `${stations.length > 1 ? "Notamment" : "C'est"} ${join(stations.map((s) => s.name))}. Indiquez le nom complet de la gare dans votre demande, et l'heure d'arrivée du train.` : tip },
    { question: `Où aller en VTC ${d.inName} ?`, answer: `Par exemple : ${join(sites.map((s) => (s.city === d.name ? s.name : `${s.name} (${s.city})`)))}. Pour un aller-retour, donnez aussi l'heure de retour souhaitée.` },
    { question: `Peut-on réserver un chauffeur VTC ${d.inName} avec Relais VTC ?`, answer: bookable(d, drivers) },
    ...(event ? [{ question: `Comment prévoir un VTC pour « ${event.name} » (${event.city}) ?`, answer: `${eventWhen(event, today)}${hasDates(event, today) ? "" : " en général"}. Réservez l'aller et le retour à l'avance : un VTC ne se prend pas dans la rue, et les accès changent souvent les jours d'événement.` }] : []),
    { question: `Combien coûte un VTC ${d.inName} ?`, answer: `Chaque chauffeur fixe ses tarifs. Le prix dépend de la distance, de la durée et des options. Il s'affiche avant l'envoi de votre demande et ne change plus après la confirmation, sauf si vous modifiez la course ou si l'attente est facturée.` },
  ];
}

/** Les départements d'une région, dans l'ordre alphabétique. */
export const departmentsOfRegion = (codes: readonly string[]): Department[] => DEPARTMENTS.filter((d) => codes.includes(d.code)).sort((a, b) => a.name.localeCompare(b.name, "fr"));
