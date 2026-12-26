const NANTES = "/chauffeurs/nantes";

export function nantesEntry(kind: "adresse" | "aeroport" | "gare"): string {
  if (kind === "aeroport") return `${NANTES}/aeroport-nantes-atlantique`;
  if (kind === "gare") return `${NANTES}/gare-de-nantes`;
  return NANTES;
}

export const TRACKING_STEPS = ["Demande reçue", "Course confirmée", "En route", "Sur place", "À bord", "Terminée"] as const;

export function trackingStage(status: string): { step: number | null; refresh: boolean } {
  switch (status) {
    case "draft": case "quoted": return { step: 0, refresh: true };
    case "confirmed": case "accepted": return { step: 1, refresh: true };
    case "en_route": return { step: 2, refresh: true };
    case "arrived": return { step: 3, refresh: true };
    case "on_board": return { step: 4, refresh: true };
    case "completed": return { step: 5, refresh: false };
    default: return { step: null, refresh: false };
  }
}
