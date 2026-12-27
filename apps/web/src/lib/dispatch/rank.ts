import type { AgendaConflict } from "./availability";

export type DispatchCandidate = { id: string; verified: boolean; documentsValid: boolean; servesZone: boolean; categoryMatches: boolean; available: boolean; seats: number; luggage: number; etaSeconds: number | null; agenda?: AgendaConflict };
type DispatchRequest = { passengers: number; luggage: number; maxWaitSeconds: number };
type Exclusion = "non-verifie" | "documents" | "zone" | "categorie" | "indisponible" | "capacite" | "approche-inconnue" | "trop-tard" | "agenda-absence" | "agenda-course" | "agenda-inconnu";
type Ranking = { valid: boolean; eligible: { id: string; etaSeconds: number }[]; excluded: { id: string; reason: Exclusion }[] };

const nonnegativeInteger = (n: number) => Number.isSafeInteger(n) && n >= 0;

export function rankDispatch(request: DispatchRequest, candidates: readonly DispatchCandidate[]): Ranking {
  const { passengers, luggage, maxWaitSeconds } = request;
  if (!nonnegativeInteger(passengers) || passengers === 0 || !nonnegativeInteger(luggage) || !nonnegativeInteger(maxWaitSeconds)) {
    return { valid: false, eligible: [], excluded: [] };
  }

  const eligible: Ranking["eligible"] = [];
  const excluded: Ranking["excluded"] = [];
  for (const { id, verified, documentsValid, servesZone, categoryMatches, available, seats, luggage: capacity, etaSeconds, agenda } of candidates) {
    if (!verified) excluded.push({ id, reason: "non-verifie" });
    else if (!documentsValid) excluded.push({ id, reason: "documents" });
    else if (!servesZone) excluded.push({ id, reason: "zone" });
    else if (!categoryMatches) excluded.push({ id, reason: "categorie" });
    else if (!available) excluded.push({ id, reason: "indisponible" });
    else if (!nonnegativeInteger(seats) || !nonnegativeInteger(capacity) || seats < passengers || capacity < luggage) {
      excluded.push({ id, reason: "capacite" });
    } else if (agenda) {
      const reason = ({ absence: "agenda-absence", course: "agenda-course", prive: "agenda-course", inconnu: "agenda-inconnu" } as const)[agenda];
      excluded.push({ id, reason });
    } else if (etaSeconds === null || !nonnegativeInteger(etaSeconds)) excluded.push({ id, reason: "approche-inconnue" });
    else if (etaSeconds > maxWaitSeconds) excluded.push({ id, reason: "trop-tard" });
    else eligible.push({ id, etaSeconds });
  }

  eligible.sort((a, b) => a.etaSeconds - b.etaSeconds || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return { valid: true, eligible, excluded };
}
