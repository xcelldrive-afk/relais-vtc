/** Page d'une grande ville : position, gares, aéroports, événements, villes proches et réponses, calculés à partir de données publiques. */
import { CITIES, cityBySlug, crowKm, TRANSPORT_HUBS, type City, type Hub } from "@relais/shared";
import { CITY_DATA } from "./city-data";
import { CITY_PROFILES, cityProfile } from "./city-profiles";
import { DEPARTMENT_DATA } from "./department-data";
import { bookable } from "./department-view";
import type { Faq } from "./local-content";
import { EVENTS, eventWhen, hasDates, IATA, upcoming, type RegionEvent } from "./region-content";
import { atPlace } from "./seo-paths";

export const cityPath = (slug: string) => `/chauffeurs/${slug}`;
/** Villes qui ont une page même sans chauffeur : leur contenu leur est propre. */
export const hasCityPage = (slug: string): boolean => !!CITY_PROFILES[slug] && !!cityBySlug(slug);
export const citiesOf = (department: string): City[] => CITIES.filter((c) => c.department === department);
const at = (slug: string) => { const [, lat, lon] = CITY_DATA[slug]!; return { lat, lon }; };
export const cityPopulation = (slug: string): number => CITY_DATA[slug]![0];
export const cityGeo = (slug: string) => at(slug);

const STATIONS = Object.values(DEPARTMENT_DATA).flatMap((d) => d.stations.map(([name, lat, lon]) => ({ name, lat, lon })));
export type Near = { name: string; km: number };
/** Villes dont la gare n'est pas une grande gare : elle existe, on la cite en premier. Vérifié avec Trainline Stations le 28/12/2026. */
const LOCAL: Record<string, Near> = {
  "chateaubriant": { name: "Châteaubriant (tram-train de Nantes, TER de Rennes)", km: 0 }, "pornic": { name: "Pornic", km: 1 }, "reze": { name: "Rezé – Pont-Rousseau", km: 1 }, "saint-herblain": { name: "Basse-Indre – Saint-Herblain", km: 2 },
  "tourcoing": { name: "Tourcoing", km: 1 }, "le-creusot": { name: "Le Creusot", km: 1 }, "digne-les-bains": { name: "Digne-les-Bains (train des Pignes)", km: 1 }, "roissy-en-france": { name: "Aéroport Charles de Gaulle 2 TGV", km: 4 },
};
/** La gare de la ville, sinon la gare principale la plus proche à 30 km au plus, puis celles qui sont vraiment à côté (12 km). */
export const cityStations = (slug: string): Near[] => {
  const own = LOCAL[slug], main = STATIONS.map((s) => ({ name: s.name, km: crowKm(at(slug), s) })).sort((a, b) => a.km - b.km).filter((s, i) => s.km <= (i || own ? 12 : 30));
  return [...(own ? [own] : []), ...main].slice(0, 3);
};
export const cityAirports = (slug: string): (Hub & { km: number })[] => TRANSPORT_HUBS.filter((h) => h.kind === "aeroport").map((h) => ({ ...h, km: crowKm(at(slug), h) })).sort((a, b) => a.km - b.km).slice(0, 2);
/** Événements dans la ville ou juste à côté. */
export const cityEvents = (slug: string, today: string): RegionEvent[] => upcoming(EVENTS.filter((x) => crowKm(at(slug), x) <= 12), today).slice(0, 4);
export const nearCities = (slug: string): City[] => CITIES.filter((c) => c.slug !== slug && hasCityPage(c.slug)).map((c) => ({ c, km: crowKm(at(slug), at(c.slug)) })).filter((x) => x.km <= 130).sort((a, b) => a.km - b.km).slice(0, 5).map((x) => x.c);
export const kmLabel = (km: number): string => (km <= 2 ? "sur place" : `à ${km} km`);

const lower = (h: Hub) => h.name.replace(/^Aéroport/, "aéroport");
/** Trois raisons de venir, une question chacune : visite, saison, travail. */
export function lifeQuestions(slug: string): Faq[] {
  const p = cityProfile(slug), name = cityBySlug(slug)?.name;
  return p && name ? [
    { question: `Que voir ${atPlace(name)} ?`, answer: p.visit },
    { question: `Quand y a-t-il le plus de monde ${atPlace(name)} ?`, answer: p.season },
    { question: `Où se rend-on pour le travail ${atPlace(name)} ?`, answer: p.work },
  ] : [];
}
export function cityQuestions(slug: string, drivers: number, today: string, orders = false): Faq[] {
  const name = cityBySlug(slug)!.name, [first, second] = cityAirports(slug) as [Hub & { km: number }, Hub & { km: number }], event = cityEvents(slug, today).find((x) => hasDates(x, today));
  return [
    { question: `Quel aéroport pour aller ${atPlace(name)} ?`, answer: `Le plus proche des principaux aéroports français est l'${lower(first)} (${IATA[first.slug]}), à ${first.km} km à vol d'oiseau ; vient ensuite l'${lower(second)} (${IATA[second.slug]}), à ${second.km} km. Des lignes régionales changent selon la saison : vérifiez que la vôtre existe à votre date.${cityBySlug(slug)!.department === "74" ? " L'aéroport de Genève, en Suisse, est souvent le plus pratique pour la Haute-Savoie." : ""}` },
    { question: `Quelle gare choisir pour aller ${atPlace(name)} ?`, answer: cityStations(slug).length
      ? `${cityStations(slug).map(s => `${s.name} (${s.km === 0 ? "moins d’un km du centre" : `${s.km} km à vol d’oiseau`})`).join(" ; ")}. Ce sont les gares du référentiel autour du centre. Vérifiez le nom complet et les trains disponibles sur votre billet.`
      : "Notre liste des gares principales n’en indique aucune à moins de 30 km du centre. Vérifiez les correspondances locales auprès du transporteur et préparez le dernier trajet par la route." },
    ...lifeQuestions(slug),
    ...(event ? [{ question: `Quelles sont les dates de « ${event.name} » (${event.city}) ?`, answer: `${eventWhen(event, today)}. Prévoyez le trajet de retour en même temps que l'aller : les accès sont souvent modifiés pendant l'événement.` }] : []),
    { question: `Taxi ou VTC ${atPlace(name)} : que choisir ?`, answer: `Un taxi pour partir tout de suite, à une station ou par téléphone : Relais VTC n'en réserve pas. Un VTC pour un trajet prévu, avec une heure et un prix fixés avant le départ.` },
    { question: `Peut-on réserver un chauffeur VTC ${atPlace(name)} avec Relais VTC ?`, answer: bookable(drivers, orders) },
  ];
}
