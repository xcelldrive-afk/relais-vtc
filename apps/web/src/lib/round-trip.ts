import "server-only";
/** L'autre trajet d'un aller-retour (migration 0122), pour les pages de suivi. */
import { sqlOwner } from "@/lib/db";

export type OtherLeg = { token: string; isReturn: boolean; pickupAt: Date; state: string };
const STATE: Record<string, string> = {
  draft: "en attente de confirmation", quoted: "en attente de confirmation", searching: "confirmé", external: "confirmé", confirmed: "confirmé", accepted: "confirmé",
  en_route: "chauffeur en route", arrived: "chauffeur sur place", on_board: "en cours", completed: "terminé", done: "terminé", cancelled: "annulé", no_show: "client absent",
};
/** `null` : trajet simple. Une panne, ou une base sans 0122, ne bloque jamais le suivi. */
export type GroupVehicle = OtherLeg & { position: number; here: boolean };
/** Les véhicules d'un groupe, celui de la page compris (migration 0124). Vide : course simple. Une panne ne bloque jamais le suivi. */
export async function getGroupVehicles(token: string): Promise<GroupVehicle[]> {
  if (!/^[A-Za-z0-9_-]{24}$/.test(token)) return [];
  try {
    return ((await sqlOwner()`SELECT * FROM app.public_ride_group(${token})`) as { token: string; is_return: boolean; position: number; pickup_at: string | Date; status: string; here: boolean }[])
      .map((r) => ({ token: r.token, isReturn: r.is_return, position: Number(r.position), pickupAt: new Date(r.pickup_at), state: STATE[r.status] ?? "à vérifier", here: r.here }));
  } catch { return []; }
}

export async function getOtherLeg(token: string): Promise<OtherLeg | null> {
  if (!/^[A-Za-z0-9_-]{24}$/.test(token)) return null;
  try {
    const [r] = (await sqlOwner()`SELECT * FROM app.public_other_leg(${token})`) as { token: string; is_return: boolean; pickup_at: string | Date; status: string }[];
    return r ? { token: r.token, isReturn: r.is_return, pickupAt: new Date(r.pickup_at), state: STATE[r.status] ?? "à vérifier" } : null;
  } catch { return null; }
}
