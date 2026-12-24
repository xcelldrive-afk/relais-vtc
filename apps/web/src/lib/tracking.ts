/**
 * Suivi de course par le client, sans compte : un lien secret (/suivi/<jeton>) montre l'état de la course,
 * le chauffeur qui roule et, dès l'acceptation, le véhicule. Annulation en ligne jusqu'à 2 h avant la prise en charge.
 * Jamais les coordonnées du client ni la commission.
 */
import { isDriverPilot } from "@/lib/pilot-config";
import {isPilotCheckoutEnabled} from "@/lib/payments/pilot-checkout";
import {paymentStatus,paymentLabel,paymentBlocksDeparture,type PaymentStatus} from "@/lib/payments/required-payment";
import { sqlOwner } from "@/lib/db";

const TOKEN = /^[A-Za-z0-9_-]{24}$/;

export type Tracking = {
  reference: string;
  status: string;
  pickupAt: Date;
  pickupAddress: string;
  dropoffAddress: string;
  totalCents: number | null;
  ownerCompany: string;
  driverCompany: string;
  driverPhone: string | null;
  vehicleLabel: string | null;
  plate: string | null;
  canCancel: boolean;
  /** Course terminée depuis moins de 30 jours et pas encore notée. */
  canReview: boolean;
  reviewed: boolean;
  payment?:PaymentStatus;
  networkState?: "requested"|"pending"|"assigned"|"closed";
};

export class TrackingError extends Error {
  constructor(public readonly reason: "not_found" | "too_late") {
    super(`Suivi : ${reason}`);
    this.name = "TrackingError";
  }
}

export function trackingUrl(origin: string, token: string): string {
  return `${origin.replace(/\/+$/, "")}/suivi/${token}`;
}

type Row = {
  reference: string; status: string; pickup_at: string | Date; pickup_address: string; dropoff_address: string;
  total_cents: string | number | null; owner_company: string; driver_company: string; driver_phone: string | null;
  vehicle_label: string | null; plate: string | null; can_cancel: boolean; can_review?: boolean; reviewed?: boolean; network_state?:Tracking["networkState"]|null; payment_state?:string|null;
};

export async function getTracking(token: string): Promise<Tracking | null> {
  if (!TOKEN.test(token)) return null;
  let rows:Row[];
  if (isDriverPilot(process.env)) {
    try {
      // Même instantané SQL pour le chauffeur et l'état d'attribution.
      rows=(await sqlOwner()`SELECT t.*, app.public_network_tracking(${token}) AS network_state, app.public_pilot_payment_state(${token}) AS payment_state FROM app.public_tracking(${token}) t`) as Row[];
    } catch (e) {
      // Avant 0057 aucune demande réseau ne peut exister. Autres pannes : pas de faux affichage.
      if ((e as {code?:string}).code!=="42883") throw e;
      try { rows=(await sqlOwner()`SELECT t.*, app.public_network_tracking(${token}) AS network_state FROM app.public_tracking(${token}) t`) as Row[]; } catch (legacy) { if((legacy as {code?:string}).code!=="42883")throw legacy; rows=(await sqlOwner()`SELECT * FROM app.public_tracking(${token})`) as Row[]; }
      if(isPilotCheckoutEnabled(process.env))rows=rows.map(r=>({...r,payment_state:"unavailable"}));
    }
  } else rows=(await sqlOwner()`SELECT * FROM app.public_tracking(${token})`) as Row[];
  const r=rows[0];
  if(!r)return null;
  const networkState=r.network_state??undefined;
  return {
    reference: r.reference,
    status: r.status,
    pickupAt: new Date(r.pickup_at),
    pickupAddress: r.pickup_address,
    dropoffAddress: r.dropoff_address,
    totalCents: r.total_cents === null ? null : Number(r.total_cents),
    ownerCompany: r.owner_company,
    driverCompany: r.driver_company,
    driverPhone: r.driver_phone,
    vehicleLabel: r.vehicle_label,
    plate: r.plate,
    canCancel: r.can_cancel,
    canReview: r.can_review === true,
    reviewed: r.reviewed === true,
    ...(r.payment_state?{payment:paymentStatus(r.payment_state)}:{}),
    ...(networkState ? { networkState } : {}),
  };
}

export async function cancelByClient(token: string): Promise<string> {
  if (!TOKEN.test(token)) throw new TrackingError("not_found");
  try {
    const rows = (await sqlOwner()`SELECT app.public_cancel_by_client(${token}) AS reference`) as { reference: string }[];
    return rows[0]!.reference;
  } catch (e) {
    const code = (e as { code?: string }).code;
    if (code === "P0001") throw new TrackingError("too_late");
    if (code === "P0002") throw new TrackingError("not_found");
    throw e;
  }
}

const CONFIRMED = { title: "Course confirmée", detail: "Votre chauffeur sera là à l'heure prévue." };
const STATUS_TEXT: Record<string, { title: string; detail: string }> = {
  draft: { title: "Demande reçue", detail: "Le chauffeur vous recontacte pour confirmer la course." },
  quoted: { title: "Devis à valider", detail: "Votre chauffeur prépare ou attend la validation du devis. Contactez-le si vous n’avez pas reçu le lien." },
  confirmed: CONFIRMED,
  accepted: CONFIRMED,
  en_route: { title: "Votre chauffeur est en route", detail: "Il arrive au point de départ." },
  arrived: { title: "Votre chauffeur est sur place", detail: "Il vous attend au point de départ." },
  on_board: { title: "Bon trajet", detail: "Vous êtes à bord." },
  completed: { title: "Course terminée", detail: "Merci d'avoir voyagé avec nous." },
  cancelled: { title: "Course annulée", detail: "Cette course n'aura pas lieu." },
  no_show: { title: "Course close", detail: "Le chauffeur ne vous a pas trouvé au point de départ." },
};

/** Texte montré au client (vouvoiement). « Acceptée » par un collègue reste « confirmée » pour lui. */
export function clientStatusText(status: string,networkPending=false,payment:PaymentStatus="not_required"): { title: string; detail: string } {
  if (networkPending && status==="confirmed") return {title:"Recherche d’un chauffeur du réseau",detail:"Votre chauffeur référent recherche un collègue. La prise en charge n’est pas encore attribuée."};
  if(["accepted","confirmed"].includes(status)&&paymentBlocksDeparture(payment))return {title:paymentLabel(payment),detail:"Votre réservation attend la validation du règlement de test. Aucun débit réel."};
  return STATUS_TEXT[status] ?? { title: "Suivi de la course", detail: "" };
}

export class ReviewInputError extends Error {
  constructor(public readonly reason: "rating" | "comment" | "name" | "not_found" | "closed" | "already") {
    super(`Avis : ${reason}`);
    this.name = "ReviewInputError";
  }
}

/** Avis vérifié du client (après la course, une fois, dans les 30 jours ; contrôlé par la base, migration 0024). */
export async function submitReview(token: string, input: { rating: number; comment: string; name: string }): Promise<void> {
  if (!Number.isInteger(input.rating) || input.rating < 1 || input.rating > 5) throw new ReviewInputError("rating");
  const comment = input.comment.trim();
  const name = input.name.trim();
  if (comment.length > 500) throw new ReviewInputError("comment");
  if (name.length > 40) throw new ReviewInputError("name");
  if (!TOKEN.test(token)) throw new ReviewInputError("not_found");
  try {
    await sqlOwner()`SELECT app.public_submit_review(${token}, ${input.rating}, ${comment}, ${name})`;
  } catch (e) {
    const code = (e as { code?: string }).code;
    if (code === "P0001") throw new ReviewInputError("closed");
    if (code === "23505") throw new ReviewInputError("already");
    if (code === "P0002") throw new ReviewInputError("not_found");
    throw e;
  }
}
