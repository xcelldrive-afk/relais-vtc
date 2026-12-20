import "server-only";
import { withUser } from "@/lib/db";

export const RESERVATION_FILTERS = [
  { id: "attente", label: "À traiter" },
  { id: "confirmees", label: "Confirmées" },
  { id: "en-cours", label: "En cours" },
  { id: "cloturees", label: "Clôturées" },
] as const;
export type ReservationFilter = (typeof RESERVATION_FILTERS)[number]["id"];
export const RESERVATION_PAGE_SIZE = 50;
export const RESERVATION_MAX_PAGE = 9999;

export function reservationFilter(value: unknown): ReservationFilter {
  return RESERVATION_FILTERS.find(({ id }) => id === value)?.id ?? "attente";
}

export function reservationPage(value: unknown): number {
  return typeof value === "string" && /^[1-9][0-9]{0,3}$/.test(value) ? Number(value) : 1;
}

type Row = { reference: string; pickup_at: string; status: string; owner: string; carrier: string | null };
type Result = { counts: Record<ReservationFilter, number>; items: Row[] };

/** La base contrôle le rôle administrateur indépendamment de la page. */
export async function getAdminReservations(adminId: string, filter: ReservationFilter = "attente", page = 1) {
  const view = reservationFilter(filter);
  const number = reservationPage(String(page));
  const [rows] = await withUser(adminId, (sql) => [
    sql`SELECT app.admin_public_reservations(${view}::text, ${number}::int) AS data`,
  ]);
  const data = (rows as { data: Result }[])[0]?.data;
  if (!data) throw new Error("Vue des réservations indisponible");
  return {
    counts: data.counts,
    items: data.items.map(({ pickup_at, ...row }) => ({ ...row, pickupAt: new Date(pickup_at) })),
  };
}
