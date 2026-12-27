/** Plateformes dont un chauffeur peut enregistrer les courses (mêmes valeurs que l'enum app.ride_platform). */
export const RIDE_PLATFORMS = [
  { id: "booking_taxi", label: "Booking.com Taxi" },
  { id: "transferz", label: "Transferz" },
  { id: "welcome_pickups", label: "Welcome Pickups" },
  { id: "transfeero", label: "Transfeero" },
  { id: "gettransfer", label: "GetTransfer" },
  { id: "mozio", label: "Mozio" },
  { id: "jayride", label: "Jayride" },
  { id: "holidaytaxis", label: "HolidayTaxis" },
  { id: "autre", label: "Autre plateforme" },
] as const;

export type RidePlatform = (typeof RIDE_PLATFORMS)[number]["id"];

export function isRidePlatform(v: unknown): v is RidePlatform {
  return typeof v === "string" && RIDE_PLATFORMS.some((p) => p.id === v);
}

export function platformLabel(id: RidePlatform): string {
  return RIDE_PLATFORMS.find((p) => p.id === id)?.label ?? "Plateforme";
}
