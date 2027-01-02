/** Page d'un département : aéroports proches, gares, événements et réponses, à partir de données vérifiables. */
import { crowKm, departmentByCode, DEPARTMENTS, hubDepartment, TRANSPORT_HUBS, CITIES, type Department, type Hub } from "@relais/shared";
import { DEPARTMENT_CONTENT } from "./department-content";
import { DEPARTMENT_DATA, EVENT_DEPARTMENT } from "./department-data";
import { ORDER_ANSWER, type Faq } from "./local-content";
import { DEPARTMENT_LIFE } from "./territory-life";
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

export const MAX_STATION_KM = 50;
export type SiteAccess = { name: string; city: string; station: { name: string; km: number } | null; airport: NearAirport };
/** Pour chaque lieu connu : la gare principale et l'aéroport les plus proches, même dans le département voisin. */
export function siteAccess(code: string): SiteAccess[] {
  const airports = TRANSPORT_HUBS.filter((h) => h.kind === "aeroport");
  return DEPARTMENT_CONTENT[code]!.sites.map((s, i) => {
    const [lat, lon, name, km] = DEPARTMENT_DATA[code]!.sites[i]!;
    const airport = airports.map((h) => ({ ...h, km: crowKm({ lat, lon }, h), inside: hubDepartment(h) === code })).sort((a, b) => a.km - b.km)[0]!;
    return { ...s, station: km <= MAX_STATION_KM ? { name, km } : null, airport };
  });
}
/** « Gare de », ou « Paris Gare de Lyon » tel quel. */
const station = (n: string) => (/gare|aéroport/i.test(n) ? n : `la gare ${ofPlace(n)}`);

export const bookable = (drivers: number, orders: boolean) => drivers > 0
  ? `Oui : ${drivers > 1 ? `${drivers} chauffeurs y sont réservables` : "un chauffeur y est réservable"} aujourd'hui. Vous voyez le prix avant d'envoyer votre demande. Si le chauffeur est libre, la course est confirmée aussitôt.`
  : orders ? ORDER_ANSWER : "Pas encore : aucun chauffeur n'y est réservable aujourd'hui. Cette page change dès qu'un chauffeur vérifié s'y installe.";

/** Seulement des réponses propres au département : aucune question générique recopiée d'une page à l'autre. */
export function departmentAnswers(d: Department, drivers: number, today: string, orders = false): Faq[] {
  const near = airportsNear(d.code), pref = prefectureOf(d), event = eventsIn(d.code, today)[0];
  const [first, ...rest] = near as [NearAirport, ...NearAirport[]];
  // Le lieu le plus parlant : celui dont la gare la plus proche n'est pas sur place.
  const far = siteAccess(d.code).filter((s) => s.station && s.station.km > 0 && s.city !== d.name).sort((a, b) => a.station!.km - b.station!.km).at(-1);
  return [
    { question: `Quel est l'aéroport le plus proche ${ofPlace(pref)} ?`, answer: `Parmi les principaux aéroports français, c'est l'${lower(first)} (${IATA[first.slug]}), à ${first.km} km à vol d'oiseau. Viennent ensuite ${join(rest.map((h) => `l'${lower(h)} (${h.km} km)`))}. La distance par la route est plus longue.` },
    ...(far ? [{ question: `Quelle gare choisir pour ${far.city} ?`, answer: `La gare principale la plus proche est ${station(far.station!.name)}, à ${far.station!.km} km à vol d'oiseau. Côté avion, l'${lower(far.airport)} est à ${far.airport.km} km. Il faut finir en voiture : prévoyez-la avant d'arriver.` }] : []),
    { question: `Quand y a-t-il le plus de monde ${d.inName} ?`, answer: DEPARTMENT_LIFE[d.code]!.season },
    { question: `Où se rend-on pour le travail ${d.inName} ?`, answer: DEPARTMENT_LIFE[d.code]!.work },
    { question: `Peut-on réserver un chauffeur VTC ${d.inName} avec Relais VTC ?`, answer: bookable(drivers, orders) },
    ...(event ? [{ question: `Quand a lieu « ${event.name} » (${event.city}) ?`, answer: `${eventWhen(event, today)}${hasDates(event, today) ? "" : " en général"}. ${event.text} Les accès changent souvent ces jours-là : fixez le point de rendez-vous à l'avance.` }] : []),
  ];
}

/** Les départements d'une région, dans l'ordre alphabétique. */
export const departmentsOfRegion = (codes: readonly string[]): Department[] => DEPARTMENTS.filter((d) => codes.includes(d.code)).sort((a, b) => a.name.localeCompare(b.name, "fr"));
