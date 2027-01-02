/**
 * Demande en ligne restée sans réponse (migration 0093) : 1 heure, ou 15 minutes si le départ est dans moins de 3 heures.
 * Le client compare alors les chauffeurs du même département pour le même trajet, puis change en un geste.
 */
import { toParisLocal } from "@relais/shared";
import { sqlOwner, withUser } from "@/lib/db";
import { instantAllowed } from "@/lib/instant";
import { departmentsOf, getDirectory } from "@/lib/directory";
import { comparePublicRide, estimatePublicRide, getPublicDriver, PublicBookingError, type PublicRideInput } from "@/lib/public-booking";

const TOKEN = /^[A-Za-z0-9_-]{24}$/;
const MAX_ALTERNATIVES = 5;

export type RequestState = { waiting: boolean; answerBy: Date; switchable: boolean; switchableLater: boolean; replacedToken: string | null; ownerSlug: string; ride: PublicRideInput; /** Course confirmée que son chauffeur passe à un collègue. */ relay?: boolean };
type Row = {
  waiting: boolean; answer_by: string | Date; switchable: boolean; switchable_later: boolean; replaced_token: string | null; owner_slug: string;
  pickup_label: string; pickup_lon: number; pickup_lat: number; dropoff_label: string; dropoff_lon: number; dropoff_lat: number;
  pickup_at: string | Date; passengers: number; luggage: number; options: Record<string, number>; relay?: boolean;
};

export async function getRequestState(token: string): Promise<RequestState | null> {
  if (!TOKEN.test(token)) return null;
  const [r] = (await sqlOwner()`SELECT * FROM app.public_request_state(${token})`) as Row[];
  if (!r) return null;
  return {
    waiting: r.waiting, answerBy: new Date(r.answer_by), switchable: r.switchable, switchableLater: r.switchable_later, replacedToken: r.replaced_token, ownerSlug: r.owner_slug, ...(r.relay ? { relay: true } : {}),
    ride: {
      pickup: { label: r.pickup_label, lon: Number(r.pickup_lon), lat: Number(r.pickup_lat) },
      dropoff: { label: r.dropoff_label, lon: Number(r.dropoff_lon), lat: Number(r.dropoff_lat) },
      pickupAt: toParisLocal(new Date(r.pickup_at)), passengers: Number(r.passengers), luggage: Number(r.luggage), options: r.options ?? {},
    },
  };
}

export type SwitchReason = "too_late" | "unavailable" | "price";
export class SwitchError extends Error {
  constructor(public readonly reason: SwitchReason, public readonly cents?: number) {
    super(`Changement de chauffeur : ${reason}`);
    this.name = "SwitchError";
  }
}

export type Alternative = { slug: string; company: string; city: string; vehicle: string | null; seats: number | null; cents: number; /** Libre : confirmé dès le choix. */ instant: boolean };

/** Chauffeurs du même département, présents ce jour-là, avec assez de places et les options demandées. Du moins cher au plus cher. */
export async function listAlternatives(token: string): Promise<Alternative[]> {
  const s = await getRequestState(token);
  if (!s?.switchable) throw new SwitchError("too_late");
  const directory = await getDirectory();
  const owner = directory.find((d) => d.slug === s.ownerSlug);
  const near = owner ? departmentsOf(owner) : new Set<string>();
  const others = directory.filter((d) => d.slug !== s.ownerSlug && (near.size === 0 || [...departmentsOf(d)].some((c) => near.has(c))));
  if (others.length === 0) return [];
  const { prices } = await comparePublicRide(others.map((d) => d.slug), s.ride);
  return others.flatMap((d) => {
    const p = prices[d.slug];
    return p && "cents" in p ? [{ slug: d.slug, company: d.company, city: d.city, vehicle: d.vehicle, seats: d.seats, cents: p.cents, instant: p.instant === true }] : [];
  }).sort((a, b) => a.cents - b.cents).slice(0, MAX_ALTERNATIVES);
}

/** Le prix affiché vaut accord : s'il a changé, le client le revoit avant l'envoi. La base refuse si le chauffeur vient de répondre. */
export async function switchDriver(token: string, slug: string, displayedCents: number): Promise<string> {
  const s = await getRequestState(token);
  if (s?.replacedToken) return s.replacedToken;
  if (!s?.switchable) throw new SwitchError("too_late");
  try {
    const [driver, est] = await Promise.all([getPublicDriver(slug), estimatePublicRide(slug, s.ride)]);
    if (!driver) throw new SwitchError("unavailable");
    if (est.totalCents !== displayedCents) throw new SwitchError("price", est.totalCents);
    const offer = {
      slug: driver.slug, totalCents: est.totalCents, distanceM: est.distanceM, durationS: est.durationS, vehicleCategory: driver.vehicleCategory,
      instantOk: await instantAllowed(driver, s.ride.pickup, est.routeSource),
      breakdown: { lines: est.lines, routeSource: est.routeSource, channel: "changement de chauffeur" },
    };
    const [row] = (await sqlOwner()`SELECT * FROM app.public_switch_driver(${token}, ${JSON.stringify(offer)}::jsonb)`) as { tracking_token: string }[];
    return row!.tracking_token;
  } catch (e) {
    if (e instanceof PublicBookingError) throw new SwitchError("unavailable");
    const code = (e as { code?: string }).code;
    if (code === "P0093") throw new SwitchError("too_late");
    if (code === "P0001" || code === "P0002") throw new SwitchError("unavailable");
    throw e;
  }
}

/** Côté chauffeur : jusqu'à quand répondre, et si le client pourra ensuite en choisir un autre. */
export type Deadline = { answerBy: Date; canSwitch: boolean };
export async function getDeadline(driverId: string, bookingId: string): Promise<Deadline | null> {
  const [rows] = await withUser(driverId, (sql) => [sql`SELECT * FROM app.my_request_deadline(${bookingId})`]);
  const r = (rows as { answer_by: string | Date; can_switch: boolean }[])[0];
  return r ? { answerBy: new Date(r.answer_by), canSwitch: r.can_switch } : null;
}

/** Relances dues (chauffeur, puis client). La base garantit une seule relance de chaque. */
export async function followUnanswered(): Promise<{ reminded: number; told: number }> {
  const [r] = (await sqlOwner()`SELECT * FROM app.follow_unanswered()`) as { reminded: number; told: number }[];
  return { reminded: Number(r?.reminded ?? 0), told: Number(r?.told ?? 0) };
}
