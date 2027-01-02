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
  { id: "sixt_ride", label: "SIXT ride" },
  { id: "trip_com", label: "Trip.com" },
  { id: "oulvgo", label: "Oulvgo" },
  { id: "get_e", label: "Get-E" },
  { id: "ta_connections", label: "TA Connections" },
  { id: "kiwitaxi", label: "KiwiTaxi" },
  { id: "talixo", label: "Talixo" },
  { id: "cartrawler", label: "CarTrawler" },
  { id: "mytransfers", label: "MyTransfers" },
  { id: "city_airport_taxis", label: "City Airport Taxis (WEBY)" },
  { id: "airports_taxi_transfers", label: "Airports Taxi Transfers (WEBY)" },
  { id: "ziptransfers", label: "Ziptransfers" },
  { id: "suntransfers", label: "Suntransfers" },
  { id: "rolzo", label: "Rolzo" },
  { id: "itransfers", label: "iTransfers" },
  { id: "limolane", label: "LimoLane" },
  { id: "airporttaxis", label: "AirportTaxis" },
  { id: "transferise", label: "Transferise" },
  { id: "bookvion", label: "Bookvion" },
  { id: "taxiqo", label: "Taxiqo" },
  { id: "spatnik", label: "Spatnik" },
  { id: "expatride", label: "ExpatRide" },
  { id: "jamtransfer", label: "JamTransfer" },
  { id: "autre", label: "Autre plateforme" },
] as const;

export type RidePlatform = (typeof RIDE_PLATFORMS)[number]["id"];

export function isRidePlatform(v: unknown): v is RidePlatform {
  return typeof v === "string" && RIDE_PLATFORMS.some((p) => p.id === v);
}

export function platformLabel(id: RidePlatform): string {
  return RIDE_PLATFORMS.find((p) => p.id === id)?.label ?? "Plateforme";
}
