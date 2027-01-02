/**
 * Fichier clients du chauffeur. Un client appartient au chauffeur qui le détient (RLS « own ») :
 * un collègue ne le voit jamais. Un client n'est pas supprimé : il reste lié à ses courses et factures.
 */
import { withUser } from "@/lib/db";
import { validSiren } from "@/lib/documents/client-billing";

export type ClientField = "fullName" | "phone" | "email" | "notes" | "billingAddress" | "billingSiret";

export class ClientInputError extends Error {
  constructor(public readonly field: ClientField) {
    super(`Client : ${field}`);
    this.name = "ClientInputError";
  }
}

export type ClientInput = { fullName: string; phone: string | null; email: string | null; company: string | null; notes: string | null; billingAddress: string | null; billingSiret: string | null };

export type ClientSummary = {
  id: string;
  fullName: string;
  phone: string | null;
  email: string | null;
  company: string | null;
  rides: number;
  lastRideAt: Date | null;
};

export type ClientRide = {
  id: string;
  reference: string;
  pickupAt: Date;
  pickupAddress: string;
  dropoffAddress: string;
  status: string;
  totalCents: number;
  share?: { commissionBp: number; status: "accepted" | "offered" };
  /** Écriture du registre de test, null si aucune écriture de commission. */
  commissionCents?: number | null;
};

export type ClientDetail = ClientSummary & { notes: string | null; billingAddress?: string | null; billingSiret?: string | null; history: ClientRide[] };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const clean = (v: string | undefined) => (v ?? "").trim();
const orNull = (v: string) => (v === "" ? null : v);

export function parseClient(input: Partial<Record<"fullName" | "phone" | "email" | "company" | "notes" | "billingAddress" | "billingSiret", string>>): ClientInput {
  const fullName = clean(input.fullName).replace(/\s+/g, " ");
  if (fullName.length < 2 || fullName.length > 120) throw new ClientInputError("fullName");
  const phone = clean(input.phone).replace(/[\s.()-]/g, "");
  if (phone !== "" && !/^\+?[0-9]{6,20}$/.test(phone)) throw new ClientInputError("phone");
  const email = clean(input.email).toLowerCase();
  if (email !== "" && (email.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) throw new ClientInputError("email");
  const company = clean(input.company).replace(/\s+/g, " ").slice(0, 120);
  const notes = clean(input.notes);
  if (notes.length > 1000) throw new ClientInputError("notes");
  const billingAddress = clean(input.billingAddress).replace(/\s+/g, " "), billingSiret = clean(input.billingSiret).replace(/[\s.]/g, "");
  if (billingAddress !== "" && (billingAddress.length < 5 || billingAddress.length > 300)) throw new ClientInputError("billingAddress");
  if (billingSiret !== "" && !validSiren(billingSiret)) throw new ClientInputError("billingSiret");
  return { fullName, phone: orNull(phone), email: orNull(email), company: orNull(company), notes: orNull(notes), billingAddress: orNull(billingAddress), billingSiret: orNull(billingSiret) };
}

type SummaryRow = {
  id: string; full_name: string; phone: string | null; email: string | null; company: string | null;
  rides: string | number; last_ride_at: string | Date | null; notes?: string | null; billing_address?: string | null; billing_siret?: string | null;
};

const toSummary = (r: SummaryRow): ClientSummary => ({
  id: r.id, fullName: r.full_name, phone: r.phone, email: r.email, company: r.company,
  rides: Number(r.rides), lastRideAt: r.last_ride_at ? new Date(r.last_ride_at) : null,
});

/** Motif ILIKE pour un texte saisi : % et _ sont du texte, pas des jokers. */
const likePattern = (s: string) => `%${s.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

export async function listClients(driverId: string, search?: string): Promise<ClientSummary[]> {
  const q = clean(search).slice(0, 80);
  const pattern = q === "" ? null : likePattern(q);
  const [rows] = await withUser(driverId, (sql) => [
    sql`SELECT c.id, c.full_name, c.phone, c.email, c.company,
               count(b.id) FILTER (WHERE b.status <> 'cancelled') AS rides,
               max(b.pickup_at) FILTER (WHERE b.status <> 'cancelled') AS last_ride_at
        FROM app.clients c
        LEFT JOIN app.bookings b ON b.client_id = c.id
        WHERE c.owner_driver_id = ${driverId}
          AND (${pattern}::text IS NULL OR c.full_name ILIKE ${pattern} OR c.phone ILIKE ${pattern} OR c.company ILIKE ${pattern} OR c.email ILIKE ${pattern})
        GROUP BY c.id
        ORDER BY last_ride_at DESC NULLS LAST, c.full_name
        LIMIT 200`,
  ]);
  return (rows as SummaryRow[]).map(toSummary);
}

export async function getClient(driverId: string, clientId: string): Promise<ClientDetail | null> {
  if (!UUID.test(clientId)) return null;
  const [clients, rides] = await withUser(driverId, (sql) => [
    sql`SELECT c.id, c.full_name, c.phone, c.email, c.company, c.notes, c.billing_address, c.billing_siret,
               (SELECT count(*) FROM app.bookings b WHERE b.client_id = c.id AND b.status <> 'cancelled') AS rides,
               (SELECT max(b.pickup_at) FROM app.bookings b WHERE b.client_id = c.id AND b.status <> 'cancelled') AS last_ride_at
        FROM app.clients c WHERE c.id = ${clientId} AND c.owner_driver_id = ${driverId}`,
    sql`SELECT b.id, b.reference, b.pickup_at, b.pickup_address, b.dropoff_address, b.status, pv.total_cents, s.commission_bp AS share_commission_bp, s.status AS share_status,
               (SELECT -sum(e.amount_cents) FROM app.ledger_transactions tx
                 JOIN app.ledger_entries e ON e.transaction_id=tx.id
                 JOIN app.ledger_accounts a ON a.id=e.account_id AND a.kind='sharer_commission' AND a.owner_id=${driverId}
                 WHERE tx.booking_id=b.id AND tx.test_mode AND b.status IN ('completed','no_show')) AS commission_cents
        FROM app.bookings b
        LEFT JOIN app.price_versions pv ON pv.id = b.price_version_id
        LEFT JOIN app.shares s ON s.booking_id = b.id AND s.from_driver_id = b.owner_driver_id AND s.status IN ('offered','accepted')
        WHERE b.client_id = ${clientId} AND b.owner_driver_id = ${driverId}
        ORDER BY b.pickup_at DESC,b.id LIMIT 100`,
  ]);
  const c = (clients as SummaryRow[])[0];
  if (!c) return null;
  type RideRow = { id: string; reference: string; pickup_at: string | Date; pickup_address: string; dropoff_address: string; status: string; total_cents: string | number | null; share_commission_bp?: number | null; share_status?: "offered" | "accepted" | null; commission_cents?: string | number | null };
  return {
    ...toSummary(c),
    notes: c.notes ?? null, billingAddress: c.billing_address ?? null, billingSiret: c.billing_siret ?? null,
    history: (rides as RideRow[]).map((r) => ({
      id: r.id, reference: r.reference, pickupAt: new Date(r.pickup_at), pickupAddress: r.pickup_address,
      dropoffAddress: r.dropoff_address, status: r.status, totalCents: Number(r.total_cents ?? 0),
      ...(r.commission_cents !== undefined ? {commissionCents:r.commission_cents===null?null:Number(r.commission_cents)} : {}),
      ...(r.share_commission_bp != null && (r.share_status === "offered" || r.share_status === "accepted") ? { share: { commissionBp: Number(r.share_commission_bp), status: r.share_status } } : {}),
    })),
  };
}

/** Met à jour un client du chauffeur ; false s'il n'existe pas ou n'est pas à lui. */
export async function updateClient(
  driverId: string,
  clientId: string,
  input: Partial<Record<"fullName" | "phone" | "email" | "company" | "notes" | "billingAddress" | "billingSiret", string>>,
): Promise<boolean> {
  const c = parseClient(input);
  if (!UUID.test(clientId)) return false;
  const [rows] = await withUser(driverId, (sql) => [
    sql`UPDATE app.clients SET full_name = ${c.fullName}, phone = ${c.phone}, email = ${c.email}, company = ${c.company}, notes = ${c.notes}, billing_address = ${c.billingAddress}, billing_siret = ${c.billingSiret}
        WHERE id = ${clientId} RETURNING id`,
  ]);
  return (rows as unknown[]).length > 0;
}

/** Client choisi d'avance pour une nouvelle course (lien « Nouvelle course pour ce client ») ; null s'il n'est pas au chauffeur. */
export async function getClientRef(driverId: string, clientId: string): Promise<{ id: string; fullName: string; rideCount: number } | null> {
  if (!UUID.test(clientId)) return null;
  const [rows] = await withUser(driverId, (sql) => [
    sql`SELECT c.id, c.full_name, (SELECT count(*) FROM app.bookings b WHERE b.client_id = c.id AND b.status <> 'cancelled') AS rides
        FROM app.clients c WHERE c.id = ${clientId} AND c.owner_driver_id = ${driverId}`,
  ]);
  const r = (rows as { id: string; full_name: string; rides: string | number }[])[0];
  return r ? { id: r.id, fullName: r.full_name, rideCount: Number(r.rides) } : null;
}

export type CreateClientResult = { status: "saved"; id: string } | { status: "duplicate" | "conflict" };

/** Ajout sans course. Le verrou sérialise les ajouts directs d'un même chauffeur.
 * L'ID de formulaire assure une reprise idempotente et ne donne aucun droit sur une fiche.
 * Un contact ressemblant est signalé, jamais fusionné ou rattaché à un compte passager automatiquement. */
export async function createClient(
  driverId: string,
  requestId: string,
  input: Partial<Record<"fullName" | "phone" | "email" | "company" | "notes" | "billingAddress" | "billingSiret", string>>,
): Promise<CreateClientResult> {
  if (!UUID.test(requestId)) return { status: "conflict" };
  const c = parseClient(input);
  const [, inserted, existing] = await withUser(driverId, sql => [
    sql`SELECT pg_advisory_xact_lock(hashtextextended(${driverId}::text, 0))`,
    sql`INSERT INTO app.clients (id, owner_driver_id, full_name, phone, email, company, notes)
      SELECT ${requestId}::uuid, ${driverId}::uuid, ${c.fullName}::text, ${c.phone}::text, ${c.email}::text, ${c.company}::text, ${c.notes}::text
      WHERE NOT EXISTS (
        SELECT 1 FROM app.clients WHERE owner_driver_id = ${driverId} AND lower(full_name) = lower(${c.fullName}::text)
          AND ((${c.phone}::text IS NOT NULL AND phone = ${c.phone}::text)
            OR (${c.email}::text IS NOT NULL AND lower(email) = ${c.email}::text))
      )
      ON CONFLICT (id) DO NOTHING RETURNING id`,
    sql`SELECT id, full_name, phone, email, company, notes FROM app.clients WHERE id = ${requestId} AND owner_driver_id = ${driverId}`,
  ]);
  if ((inserted as unknown[]).length > 0) return { status: "saved", id: requestId };
  const row = (existing as { full_name: string; phone: string | null; email: string | null; company: string | null; notes: string | null }[])[0];
  if (!row) return { status: "duplicate" };
  const same = row.full_name === c.fullName && row.phone === c.phone && row.email === c.email && row.company === c.company && row.notes === c.notes;
  return same ? { status: "saved", id: requestId } : { status: "conflict" };
}
