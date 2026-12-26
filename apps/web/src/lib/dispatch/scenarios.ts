import { agendaConflict, proposedSlot, type AgendaBlock } from "./availability";
import type { DispatchCandidate } from "./rank";

const inZone = { documentsValid: true, servesZone: true, categoryMatches: true } as const;

const demo: readonly (DispatchCandidate & { vehicle: "berline" | "van" })[] = [
  { ...inZone, vehicle: "berline", id: "Berline A", verified: true, available: true, seats: 4, luggage: 3, etaSeconds: 300 },
  { ...inZone, vehicle: "van", id: "Van B", verified: true, available: true, seats: 7, luggage: 7, etaSeconds: 600 },
  { ...inZone, vehicle: "van", id: "Van C", verified: true, available: false, seats: 7, luggage: 7, etaSeconds: 240 },
  { ...inZone, vehicle: "van", id: "Van D", verified: false, available: true, seats: 7, luggage: 7, etaSeconds: 180 },
  { ...inZone, vehicle: "berline", id: "Berline E", verified: true, available: true, seats: 4, luggage: 3, etaSeconds: null },
  { ...inZone, vehicle: "van", id: "Van F", verified: true, documentsValid: false, available: true, seats: 7, luggage: 7, etaSeconds: 240 },
  { ...inZone, vehicle: "van", id: "Van G", verified: true, servesZone: false, available: true, seats: 7, luggage: 7, etaSeconds: 180 },
];

export const DISPATCH_SCENARIOS = [
  { id: "gare", title: "Départ de la gare", category: "tous", passengers: 2, luggage: 2, maxWaitSeconds: 900 },
  { id: "groupe", title: "Groupe à l’aéroport", category: "van", passengers: 6, luggage: 6, maxWaitSeconds: 900 },
  { id: "urgent", title: "Van demandé en 6 min", category: "van", passengers: 6, luggage: 6, maxWaitSeconds: 360 },
  { id: "agenda", title: "Agenda chargé à Nantes", category: "tous", passengers: 2, luggage: 2, maxWaitSeconds: 900 },
] as const;

const demoTime = (hhmm: string) => Date.parse(`2027-01-11T${hhmm}:00+01:00`);
export const DEMO_PICKUP = new Date(demoTime("10:00"));
const demoAgenda: Record<string, AgendaBlock[]> = {
  "Berline A": [{ kind: "course", start: demoTime("09:00"), end: demoTime("09:58") }],
  "Berline E": [{ kind: "absence", start: demoTime("10:20"), end: demoTime("18:00") }],
};

export function dispatchScenario(raw: string | string[] | undefined) {
  const scenario = DISPATCH_SCENARIOS.find((s) => s.id === raw) ?? DISPATCH_SCENARIOS[0];
  const candidates = demo.map((driver) => {
    const etaSeconds = scenario.id === "agenda" && driver.id === "Berline E" ? 420 : driver.etaSeconds;
    return {
      ...driver, etaSeconds, categoryMatches: scenario.category === "tous" || driver.vehicle === scenario.category,
      agenda: scenario.id === "agenda" && etaSeconds !== null
        ? agendaConflict(proposedSlot(DEMO_PICKUP, 1800, etaSeconds), demoAgenda[driver.id] ?? []) : undefined,
    };
  });
  return { scenario, candidates };
}
