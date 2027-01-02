import type { Point } from "@/lib/address-search";

export type LiveRoute = { durationS: number; source: "ign" | "google" | "estimation"; line: Point[] };
export type LiveTrip = {
  status: string;
  pickup: Point | null;
  dropoff: Point | null;
  /** Position volontairement partagée par le chauffeur, pendant la course seulement. */
  car: Point | null;
  recordedAt: string | null;
  /** Avec position : trajet restant du chauffeur. Sans position : trajet prévu de la course. */
  route: LiveRoute | null;
};
