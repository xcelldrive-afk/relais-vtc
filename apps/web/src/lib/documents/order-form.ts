/**
 * Bon de commande : justificatif de la réservation préalable d'un VTC (art. R. 3120-2 du Code des transports, arrêté du 6 août 2025).
 * Lu en direct dans la course, donc toujours à jour. L'heure de réservation est celle de l'enregistrement : elle ne se saisit pas.
 */
import { formatEuros } from "@relais/shared";
import { sqlOwner, withUser } from "@/lib/db";
import { decodeLogo, type Logo, type Seller } from "./letterhead";
import type { Paper } from "./paper";
import { paperPdf } from "./paper-pdf";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TOKEN = /^[A-Za-z0-9_-]{24}$/;
export const ORDER_FORM_LAW = "Justificatif de la réservation préalable, article R. 3120-2 du Code des transports et arrêté du 6 août 2025.";
/** États où le chauffeur peut devoir le montrer. */
export const ORDER_FORM_LIVE = new Set(["confirmed", "accepted", "en_route", "arrived", "on_board"]);

export type OrderForm = {
  reference: string; seller: Seller; logo: Logo | null; phone: string | null; driver: string | null; client: string | null; clientPhone: string | null;
  bookedAt: Date; pickupAt: Date; pickup: string; dropoff: string; passengers: number; luggage: number; vehicle: string | null; plate: string | null; totalCents: number | null;
};
type Raw = {
  reference: string; seller: Seller; sellerPhone: string | null; sellerEmail: string | null; driver: string | null; client: string | null; phone: string | null; bookedAt: string; pickupAt: string;
  pickup: string; dropoff: string; passengers: number; luggage: number; vehicle: string | null; plate: string | null; totalCents: number | null; logo: string | null; logoType: string | null;
};

export function readOrderForm(r: Raw | null | undefined): OrderForm | null {
  if (!r) return null;
  const phone = r.seller.phone ?? r.sellerPhone;
  return {
    reference: r.reference, seller: { ...r.seller, phone, email: r.seller.email ?? r.sellerEmail }, logo: decodeLogo(r.logo?.replace(/\s/g, "") ?? null, r.logoType), phone, driver: r.driver, client: r.client, clientPhone: r.phone,
    bookedAt: new Date(r.bookedAt), pickupAt: new Date(r.pickupAt), pickup: r.pickup, dropoff: r.dropoff, passengers: Number(r.passengers), luggage: Number(r.luggage), vehicle: r.vehicle, plate: r.plate,
    totalCents: r.totalCents === null ? null : Number(r.totalCents),
  };
}

export async function getMyOrderForm(driverId: string, bookingId: string): Promise<OrderForm | null> {
  if (!UUID.test(bookingId)) return null;
  const [rows] = await withUser(driverId, (sql) => [sql`SELECT app.my_order_form(${bookingId}) AS f`]);
  return readOrderForm((rows as { f: Raw | null }[])[0]?.f);
}
export async function getPublicOrderForm(token: string): Promise<OrderForm | null> {
  if (!TOKEN.test(token)) return null;
  const [r] = (await sqlOwner()`SELECT app.public_order_form(${token}) AS f`) as { f: Raw | null }[];
  return readOrderForm(r?.f);
}

export type MissingItem = "address" | "registry" | "siret" | "client" | "clientPhone";
export const MISSING_LABELS: Record<MissingItem, string> = {
  address: "l’adresse ou le téléphone de ta société", registry: "ton numéro d’inscription au registre VTC", siret: "ton SIRET", client: "le nom du client", clientPhone: "le téléphone du client",
};
/** Ce qui manque parmi les mentions de l'arrêté. Le reste vient toujours de la course. */
export function missingMentions(f: OrderForm): MissingItem[] {
  return ([["address", f.seller.address || f.phone], ["registry", f.seller.vtcRegistry], ["siret", f.seller.siret], ["client", f.client], ["clientPhone", f.clientPhone]] as const).filter(([, v]) => !v).map(([k]) => k);
}
/** Course enregistrée après l'heure de départ : le bon ne prouve alors rien, et le dit. */
export const bookedTooLate = (f: OrderForm): boolean => f.bookedAt >= f.pickupAt;

const MISSING = "à compléter";
export const formStamp = (d: Date) => {
  const p = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", ...o }).format(d);
  return `${p({ day: "2-digit", month: "2-digit", year: "numeric" })} à ${p({ hour: "2-digit", minute: "2-digit" })}`;
};
/** Les mentions, dans l'ordre de l'arrêté : même liste à l'écran et dans le PDF. */
export const orderFormRows = (f: OrderForm) => ({
  exploitant: [
    ["Exploitant", f.seller.name], ["Adresse", f.seller.address ?? MISSING], ["Téléphone", f.phone ?? MISSING], ["Registre VTC", f.seller.vtcRegistry ?? MISSING], ["SIRET", f.seller.siret ?? MISSING],
  ] as [string, string][],
  client: [["Client", f.client ?? MISSING], ["Téléphone", f.clientPhone ?? MISSING]] as [string, string][],
  course: [
    ["Réservée le", formStamp(f.bookedAt)], ["Prise en charge", formStamp(f.pickupAt)], ["Lieu", f.pickup], ["Destination", f.dropoff], ["Passagers", String(f.passengers)], ["Bagages", String(f.luggage)],
    ...(f.driver ? [["Conducteur", f.driver]] as [string, string][] : []), ["Véhicule", [f.vehicle, f.plate].filter(Boolean).join(", ") || MISSING],
    ...(f.totalCents !== null ? [["Prix convenu, TTC", formatEuros(f.totalCents)]] as [string, string][] : []),
  ] as [string, string][],
});

export function orderPaper(f: OrderForm): Paper {
  const { client, course } = orderFormRows(f);
  return {
    title: "Bon de commande", number: f.reference, warning: missingMentions(f).length ? "INCOMPLET : voir les mentions « à compléter »" : bookedTooLate(f) ? "ENREGISTRÉ APRÈS LE DÉPART : ne prouve pas une réservation préalable" : null, seller: f.seller, logo: f.logo,
    meta: [course[0]!, ["Registre VTC", f.seller.vtcRegistry ?? MISSING], ["SIRET", f.seller.siret ?? MISSING]], client: { heading: "Client", lines: [client[0]![1], `Tél. ${client[1]![1]}`] },
    details: course.slice(1), lines: [], totals: [], note: null, payment: [], mentions: [ORDER_FORM_LAW], agreement: null,
  };
}
export async function buildOrderFormPdf(f: OrderForm): Promise<Uint8Array> {
  return (await paperPdf(orderPaper(f), new Date())).save({ useObjectStreams: false });
}
