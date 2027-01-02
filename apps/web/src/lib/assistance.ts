/**
 * Missions des sociétés d'assistance (XCELL seulement ; droits contrôlés par la base, migration 0029).
 * XCELL tient une fiche par assisteur, saisit chaque mission (dossier, bénéficiaire, montant accordé), la fait ou la
 * partage au réseau, puis note le paiement de l'assisteur.
 */
import { normalizePhone, parisLocalToUtc, toParisLocal } from "@relais/shared";
import { z } from "zod";
import { withUser } from "@/lib/db";
import { parseAssistanceAmount } from "@/lib/assistance-overview";

export class AssistanceError extends Error {
  constructor(public readonly field: string) {
    super(`Assistance : ${field}`);
    this.name = "AssistanceError";
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const opt = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : null));

function parse<T extends z.ZodTypeAny>(schema: T, raw: unknown): z.output<T> {
  const r = schema.safeParse(raw);
  if (!r.success) {
    const f = r.error.issues[0]?.path[0];
    throw new AssistanceError(typeof f === "string" ? f : "form");
  }
  return r.data;
}

export type AssistanceCompany = {
  id: string; name: string; paymentDays: number; marginBp: number; acceptedFees: string | null; contactEmail: string | null; notes: string | null; active: boolean;
};

export async function listCompanies(adminId: string): Promise<AssistanceCompany[]> {
  const [rows] = await withUser(adminId, (sql) => [sql`SELECT * FROM app.assistance_companies ORDER BY active DESC, name`]);
  type R = { id: string; name: string; payment_days: number; margin_bp: number; accepted_fees: string | null; contact_email: string | null; notes: string | null; active: boolean };
  return (rows as R[]).map((r) => ({
    id: r.id, name: r.name, paymentDays: Number(r.payment_days), marginBp: Number(r.margin_bp), acceptedFees: r.accepted_fees,
    contactEmail: r.contact_email, notes: r.notes, active: r.active,
  }));
}

const companyInput = z.object({
  name: z.string().trim().min(2).max(80),
  paymentDays: z.coerce.number().int().min(0).max(180),
  marginPct: z.coerce.number().min(5).max(20),
  acceptedFees: opt(300),
  contactEmail: opt(200).refine((v) => v === null || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "email"),
  notes: opt(1000),
});

export async function addCompany(adminId: string, raw: unknown): Promise<string> {
  const v = parse(companyInput, raw);
  try {
    const [rows] = await withUser(adminId, (sql) => [
      sql`INSERT INTO app.assistance_companies (name, payment_days, margin_bp, accepted_fees, contact_email, notes)
          VALUES (${v.name}, ${v.paymentDays}, ${Math.round(v.marginPct * 100)}, ${v.acceptedFees}, ${v.contactEmail}, ${v.notes}) RETURNING id`,
    ]);
    return (rows as { id: string }[])[0]!.id;
  } catch (e) {
    if ((e as { code?: string }).code === "23505") throw new AssistanceError("duplicate");
    throw e;
  }
}

const place = z.object({ label: z.string().trim().min(2).max(300), lon: z.number(), lat: z.number() });
const missionInput = z.object({
  companyId: z.string().regex(UUID),
  fileNumber: z.string().trim().min(1).max(40),
  beneficiaryName: z.string().trim().min(2).max(120),
  beneficiaryPhone: z.string().trim().max(30).optional(),
  pickup: place,
  dropoff: place,
  pickupAt: z.string(),
  passengers: z.number().int().min(1).max(8),
  amountCents: z.number().int().min(100).max(1_000_000),
  notes: z.string().trim().max(500).optional(),
});
export type MissionInput = z.input<typeof missionInput>;

export async function createMission(adminId: string, raw: unknown, now: Date = new Date()): Promise<{ bookingId: string; reference: string }> {
  const v = parse(missionInput, raw);
  const pickupAt = parisLocalToUtc(v.pickupAt);
  if (!pickupAt || pickupAt.getTime() < now.getTime() - 3600_000) throw new AssistanceError("pickupAt");
  let phone: string | null = null;
  if (v.beneficiaryPhone) {
    phone = normalizePhone(v.beneficiaryPhone);
    if (!phone) throw new AssistanceError("beneficiaryPhone");
  }
  const payload = {
    companyId: v.companyId, fileNumber: v.fileNumber, beneficiaryName: v.beneficiaryName, beneficiaryPhone: phone,
    pickupLabel: v.pickup.label, pickupLon: v.pickup.lon, pickupLat: v.pickup.lat,
    dropoffLabel: v.dropoff.label, dropoffLon: v.dropoff.lon, dropoffLat: v.dropoff.lat,
    pickupAt: pickupAt.toISOString(), passengers: v.passengers, amountCents: v.amountCents, notes: v.notes ?? "",
  };
  try {
    const [rows] = await withUser(adminId, (sql) => [sql`SELECT * FROM app.admin_create_mission(${JSON.stringify(payload)}::jsonb)`]);
    const r = (rows as { booking_id: string; reference: string }[])[0]!;
    return { bookingId: r.booking_id, reference: r.reference };
  } catch (e) {
    const code = (e as { code?: string }).code;
    if (code === "23505") throw new AssistanceError("duplicate");
    if (code === "P0002") throw new AssistanceError("companyId");
    if (code === "22023") throw new AssistanceError("amountCents");
    if (code === "42501") throw new AssistanceError("not_driver");
    throw e;
  }
}

export type Mission = {
  bookingId: string; reference: string; company: string; fileNumber: string; pickupAt: Date; pickupAddress: string; dropoffAddress: string;
  status: string; totalCents: number | null; driver: string | null; completedAt: Date | null; dueOn: string | null; paidOn: string | null;
};

const day = (v: string | Date | null) => (v === null ? null : typeof v === "string" ? v.slice(0, 10) : toParisLocal(v).slice(0, 10));

export async function listMissions(adminId: string): Promise<Mission[]> {
  const [rows] = await withUser(adminId, (sql) => [sql`SELECT * FROM app.admin_list_missions()`]);
  type R = {
    booking_id: string; reference: string; company_name: string; file_number: string; pickup_at: string | Date; pickup_address: string;
    dropoff_address: string; status: string; total_cents: string | number | null; driver_company: string | null;
    completed_at: string | Date | null; due_on: string | Date | null; paid_on: string | Date | null;
  };
  return (rows as R[]).map((r) => ({
    bookingId: r.booking_id, reference: r.reference, company: r.company_name, fileNumber: r.file_number, pickupAt: new Date(r.pickup_at),
    pickupAddress: r.pickup_address, dropoffAddress: r.dropoff_address, status: r.status, totalCents: parseAssistanceAmount(r.total_cents),
    driver: r.driver_company, completedAt: r.completed_at ? new Date(r.completed_at) : null, dueOn: day(r.due_on), paidOn: day(r.paid_on),
  }));
}

/** Où en est le paiement d'une mission par l'assisteur. */
export function missionPayState(m: { status: string; dueOn: string | null; paidOn: string | null }, now: Date = new Date()): "à faire" | "en attente" | "en retard" | "payée" | "annulée" {
  if (m.status === "cancelled" || m.status === "no_show") return "annulée";
  if (m.paidOn) return "payée";
  if (m.status !== "completed") return "à faire";
  return m.dueOn && m.dueOn < toParisLocal(now).slice(0, 10) ? "en retard" : "en attente";
}

export async function markMissionPaid(adminId: string, bookingId: string, paidOn: string, now: Date = new Date()): Promise<void> {
  if (!UUID.test(bookingId)) throw new AssistanceError("not_found");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(paidOn) || paidOn > toParisLocal(now).slice(0, 10)) throw new AssistanceError("paidOn");
  try {
    await withUser(adminId, (sql) => [sql`SELECT app.admin_mark_mission_paid(${bookingId}, ${paidOn}::date)`]);
  } catch (e) {
    const code = (e as { code?: string }).code;
    if (code === "P0001") throw new AssistanceError("not_completed");
    if (code === "P0002") throw new AssistanceError("not_found");
    throw e;
  }
}
