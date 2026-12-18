/**
 * Modèle de nouvelle course à partir d'une course existante : « Course retour » (adresses inversées)
 * ou « Refaire cette course » (client régulier). Détenteur seulement. Le prix n'est jamais recopié :
 * le formulaire le recalcule avec la grille du jour. L'heure proposée est toujours à vérifier.
 */
import { parisLocalToUtc, toParisLocal, type OptionKind } from "@relais/shared";
import { withUser } from "@/lib/db";

export type TemplateKind = "return" | "again";
type Place = { label: string; lon: number; lat: number; kind: "address" };

export type RideTemplate = {
  kind: TemplateKind;
  pickup: Place;
  dropoff: Place;
  pickupAt: string;
  passengers: number;
  luggage: number;
  vehicleCategory: string;
  options: Partial<Record<OptionKind, number>>;
  /** Options de la course d'origine que le chauffeur ne propose plus. */
  missing: OptionKind[];
  client: { id: string; fullName: string; rideCount: number } | null;
  partnerId: string | null;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MARGIN_MS = 2 * 3600_000;

export function parseTemplateKind(v: string | undefined): TemplateKind | null {
  return v === "retour" ? "return" : v === "refaire" ? "again" : null;
}

/** Ajoute des jours au calendrier de Paris (l'heure affichée ne bouge pas au changement d'heure). */
export function addParisDays(local: string, days: number): string {
  const [date, time] = local.split("T") as [string, string];
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  const next = new Date(Date.UTC(y, m - 1, d + days));
  return `${next.toISOString().slice(0, 10)}T${time}`;
}

/** Heure de prise en charge proposée (heure de Paris, « AAAA-MM-JJTHH:MM »), au moins 2 h dans le futur. */
export function nextPickup(kind: TemplateKind, original: Date, now: Date): string {
  const step = kind === "again" ? 7 : 1;
  let local = kind === "again" ? addParisDays(toParisLocal(original), 7) : toParisLocal(new Date(original.getTime() + 3 * 3600_000));
  for (let i = 0; i < 1000 && (parisLocalToUtc(local)?.getTime() ?? 0) < now.getTime() + MARGIN_MS; i++) local = addParisDays(local, step);
  return local;
}

type Row = {
  owner_driver_id: string; pickup_at: string | Date;
  pickup_address: string; pickup_lon: number; pickup_lat: number;
  dropoff_address: string; dropoff_lon: number; dropoff_lat: number;
  passengers: number; luggage: number; vehicle_category: string;
  client_id: string | null; client_name: string | null; client_rides: string | number | null; partner_id: string | null;
};

export async function rideTemplate(
  driverId: string, bookingId: string, kind: TemplateKind, offered: Partial<Record<OptionKind, number>>, now: Date = new Date(),
): Promise<RideTemplate | null> {
  if (!UUID.test(bookingId)) return null;
  const [rows, opts] = await withUser(driverId, (sql) => [
    sql`SELECT b.owner_driver_id, b.pickup_at, b.pickup_address, b.dropoff_address, b.passengers, b.luggage, b.vehicle_category,
               public.ST_X(b.pickup_point::public.geometry) AS pickup_lon, public.ST_Y(b.pickup_point::public.geometry) AS pickup_lat,
               public.ST_X(b.dropoff_point::public.geometry) AS dropoff_lon, public.ST_Y(b.dropoff_point::public.geometry) AS dropoff_lat,
               b.client_id, c.full_name AS client_name, b.partner_id,
               (SELECT count(*) FROM app.bookings x WHERE x.client_id = b.client_id AND x.status <> 'cancelled') AS client_rides
        FROM app.bookings b LEFT JOIN app.clients c ON c.id = b.client_id
        WHERE b.id = ${bookingId}`,
    sql`SELECT kind, quantity FROM app.booking_options WHERE booking_id = ${bookingId}`,
  ]);
  const r = (rows as Row[])[0];
  if (!r || r.owner_driver_id !== driverId) return null;
  const a: Place = { label: r.pickup_address, lon: Number(r.pickup_lon), lat: Number(r.pickup_lat), kind: "address" };
  const b: Place = { label: r.dropoff_address, lon: Number(r.dropoff_lon), lat: Number(r.dropoff_lat), kind: "address" };
  const options: Partial<Record<OptionKind, number>> = {};
  const missing: OptionKind[] = [];
  for (const o of opts as { kind: OptionKind; quantity: number }[]) {
    if (offered[o.kind] !== undefined) options[o.kind] = Number(o.quantity);
    else missing.push(o.kind);
  }
  return {
    kind,
    pickup: kind === "return" ? b : a,
    dropoff: kind === "return" ? a : b,
    pickupAt: nextPickup(kind, new Date(r.pickup_at), now),
    passengers: Number(r.passengers),
    luggage: Number(r.luggage),
    vehicleCategory: r.vehicle_category,
    options,
    missing,
    client: r.client_id && r.client_name ? { id: r.client_id, fullName: r.client_name, rideCount: Number(r.client_rides ?? 0) } : null,
    partnerId: r.partner_id,
  };
}
