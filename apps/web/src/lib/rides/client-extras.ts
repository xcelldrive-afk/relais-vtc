/** Depuis son lien de suivi, sans compte : course dans l'agenda du client, puis même trajet ou retour chez le même chauffeur. */
import { validPoint, type Place } from "@/lib/address-search";
import { fold, text, utc } from "@/lib/calendar/ics";
import { sqlOwner } from "@/lib/db";

const TOKEN = /^[A-Za-z0-9_-]{24}$/;
const DEFAULT_S = 45 * 60;

export type ClientEvent = { reference: string; company: string; pickupAt: Date; durationS: number | null; from: string; to: string };
type RideRow = {
  reference: string; status: string; source: string; pickup_at: string | Date; duration_s: number | null; slug: string; company: string; passengers: number; luggage: number;
  pickup_address: string; dropoff_address: string; from_lon: number | null; from_lat: number | null; to_lon: number | null; to_lat: number | null;
};

async function read(token: string): Promise<RideRow | null> {
  if (!TOKEN.test(token)) return null;
  const rows = (await sqlOwner()`
    SELECT b.reference, b.status, b.source, b.pickup_at, pv.duration_s, d.slug, d.company_name AS company, b.passengers::int, b.luggage::int, b.pickup_address, b.dropoff_address,
           public.ST_X(b.pickup_point::public.geometry) AS from_lon, public.ST_Y(b.pickup_point::public.geometry) AS from_lat,
           public.ST_X(b.dropoff_point::public.geometry) AS to_lon, public.ST_Y(b.dropoff_point::public.geometry) AS to_lat
    FROM app.bookings b JOIN app.drivers d ON d.id = b.owner_driver_id LEFT JOIN app.price_versions pv ON pv.id = b.price_version_id
    WHERE b.tracking_token = ${token}`) as RideRow[];
  return rows[0] ?? null;
}

/** Seulement une course confirmée et à venir : une simple demande n'a pas sa place dans un agenda. */
export async function getClientEvent(token: string, now: Date = new Date()): Promise<ClientEvent | null> {
  const r = await read(token);
  if (!r || !["confirmed", "accepted"].includes(r.status) || new Date(r.pickup_at) <= now) return null;
  return { reference: r.reference, company: r.company, pickupAt: new Date(r.pickup_at), durationS: r.duration_s, from: r.pickup_address, to: r.dropoff_address };
}

const endOf = (e: ClientEvent) => new Date(e.pickupAt.getTime() + (e.durationS ?? DEFAULT_S) * 1000);
const title = (e: ClientEvent) => `Chauffeur VTC : ${e.company}`;
const details = (e: ClientEvent, url: string) => `Départ : ${e.from}\nArrivée : ${e.to}\nDossier : ${e.reference}\nSuivi de la course : ${url}`;

/** Un seul événement, au même identifiant : l'ajouter à nouveau met à jour l'ancien. Rappel 2 heures avant. */
export function clientIcs(e: ClientEvent, url: string, now: Date): string {
  return [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//XCELL Cars and Services//Relais VTC//FR", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "BEGIN:VEVENT",
    `UID:${e.reference}@relais-vtc-client`, `DTSTAMP:${utc(now)}`, `SEQUENCE:${Math.floor(now.getTime() / 60_000) % 2_000_000_000}`, `DTSTART:${utc(e.pickupAt)}`, `DTEND:${utc(endOf(e))}`,
    `SUMMARY:${text(title(e))}`, `LOCATION:${text(e.from)}`, `DESCRIPTION:${text(details(e, url))}`, `URL:${url}`, "STATUS:CONFIRMED",
    "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${text(title(e))}`, "TRIGGER:-PT2H", "END:VALARM", "END:VEVENT", "END:VCALENDAR",
  ].map(fold).join("\r\n") + "\r\n";
}

export function googleEventUrl(e: ClientEvent, url: string): string {
  const q = new URLSearchParams({ action: "TEMPLATE", text: title(e), dates: `${utc(e.pickupAt)}/${utc(endOf(e))}`, location: e.from, details: details(e, url) });
  return `https://calendar.google.com/calendar/render?${q}`;
}

export type Rebook = { slug: string; from: Place; to: Place; passengers: number; luggage: number };
const place = (label: string, lon: number | null, lat: number | null): Place | null => {
  if (lon === null || lat === null) return null;
  const p: Place = { kind: "address", label, lon: Number(lon), lat: Number(lat) };
  return validPoint(p) ? p : null;
};

/** Clients du chauffeur seulement : jamais ceux d'une plateforme ou d'une société d'assistance. null aussi sans adresses situées. */
export async function getRebook(token: string, back: boolean): Promise<Rebook | null> {
  const r = await read(token);
  if (!r || !["own", "public"].includes(r.source) || !["confirmed", "accepted", "en_route", "arrived", "on_board", "completed"].includes(r.status)) return null;
  const a = place(r.pickup_address, r.from_lon, r.from_lat), b = place(r.dropoff_address, r.to_lon, r.to_lat);
  if (!a || !b) return null;
  return { slug: r.slug, from: back ? b : a, to: back ? a : b, passengers: r.passengers, luggage: r.luggage };
}
