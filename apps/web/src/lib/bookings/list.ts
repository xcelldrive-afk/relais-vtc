/**
 * Courses du chauffeur (détenues ou roulées), lues sous RLS.
 */
import { toParisLocal, type OptionKind, type QuoteLine, type RidePlatform } from "@relais/shared";
import { withUser } from "@/lib/db";
import { netForColleague } from "@/lib/sharing/shares";
import { parsePlatformFilter, type PlatformFilter } from "./platform-filter";

export type BookingSummary = {
  id: string;
  reference: string;
  pickupAt: Date;
  pickupAddress: string;
  dropoffAddress: string;
  status: string;
  /** Prix client pour le détenteur ; pour un collègue qui roule, son montant net. */
  totalCents: number;
  clientName: string | null;
  isOwner: boolean;
  /** Course reçue d'un compte de plateforme du chauffeur (absent sinon). */
  platform?: RidePlatform;
  /** Référence externe visible seulement pour le détenteur de la course. */
  platformRef?: string | null;
  channel?: "page" | "qr";
  /** Mission d'une société d'assistance : numéro de dossier (absent sinon). */
  fileNumber?: string;
};

export type BookingDetail = BookingSummary & {
  passengerName: string | null;
  passengerPhone: string | null;
  /** E-mail du client CRM, strictement pour le détenteur, pas celui du passager tiers. */
  clientEmail: string | null;
  passengers: number;
  luggage: number;
  options: Partial<Record<OptionKind, number>>;
  lines: QuoteLine[];
  notes: string | null;
  vehicleLabel: string;
  source: string;
  /** Le chauffeur connecté détient la course (et son client). */
  isOwner: boolean;
  /** Le chauffeur connecté fait la course (lui-même ou un collègue qui l'a prise). */
  assignedToMe: boolean;
  /** Message laissé par le client sur la page de réservation (détenteur seulement). */
  clientMessage: string | null;
  /** Partenaire apporteur et commission figée (détenteur seulement). */
  partner: { id: string; name: string; commissionBp: number } | null;
  /** Jeton du lien de suivi envoyé au client (/suivi/<jeton>), détenteur seulement. */
  trackingToken: string | null;
  /** Référence de la plateforme (course de plateforme seulement). */
  platformRef: string | null;
  /** Mission d'assistance : assisteur (lisible par XCELL seulement) et date du paiement de l'assisteur. */
  assistanceCompany: string | null;
  assistancePaidOn: string | null;
};

export type Row = {
  id: string;
  reference: string;
  pickup_at: string | Date;
  pickup_address: string;
  dropoff_address: string;
  status: string;
  total_cents: string | number | null;
  client_name: string | null;
  is_owner?: boolean;
  share_commission_bp?: number | null;
  platform?: RidePlatform | null;
  platform_ref?: string | null;
  channel?: "page" | "qr" | null;
  file_number?: string | null;
};

export const toSummary = (r: Row): BookingSummary => {
  const isOwner = r.is_owner !== false;
  const total = Number(r.total_cents ?? 0);
  return {
    id: r.id,
    reference: r.reference,
    pickupAt: new Date(r.pickup_at),
    pickupAddress: r.pickup_address,
    dropoffAddress: r.dropoff_address,
    status: r.status,
    totalCents: isOwner || r.share_commission_bp == null ? total : netForColleague(total, Number(r.share_commission_bp)),
    clientName: r.client_name,
    isOwner,
    ...(r.platform ? { platform: r.platform } : {}),
    ...(isOwner && r.platform && r.platform_ref ? { platformRef: r.platform_ref } : {}),
    ...(r.is_owner !== false && (r.channel === "page" || r.channel === "qr") ? { channel: r.channel } : {}),
    ...(r.file_number ? { fileNumber: r.file_number } : {}),
  };
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function listUpcomingBookings(driverId: string, now: Date = new Date()): Promise<BookingSummary[]> {
  const since = new Date(now.getTime() - 6 * 3600_000).toISOString();
  const [rows] = await withUser(driverId, (sql) => [
    sql`SELECT b.id, b.reference, b.pickup_at, b.pickup_address, b.dropoff_address, b.status, pv.total_cents, c.full_name AS client_name, b.platform, b.file_number,
               b.owner_driver_id = ${driverId} AS is_owner,
               (SELECT s.commission_bp FROM app.shares s WHERE s.booking_id = b.id AND s.status = 'accepted') AS share_commission_bp
        FROM app.bookings b
        LEFT JOIN app.price_versions pv ON pv.id = b.price_version_id
        LEFT JOIN app.clients c ON c.id = b.client_id
        WHERE (b.owner_driver_id = ${driverId} OR b.assigned_driver_id = ${driverId})
          AND b.pickup_at >= ${since} AND b.status <> 'cancelled'
        ORDER BY b.pickup_at
        LIMIT 100`,
  ]);
  return (rows as Row[]).map(toSummary);
}

export type BookingView = "a-venir" | "a-traiter" | "passees";
export type BookingQueue = "tout" | "web" | "devis" | "brouillons";

export const parseBookingQueue = (v: unknown): BookingQueue =>
  v === "web" || v === "devis" || v === "brouillons" ? v : "tout";
export const PAGE_SIZE = 30;

export const parseView = (v: string | undefined): BookingView => (v === "a-traiter" || v === "passees" ? v : "a-venir");

export function parsePage(v: string | undefined): number {
  if (!v || !/^\d{1,6}$/.test(v)) return 1;
  return Math.min(Math.max(Number(v), 1), 500);
}

const likePattern = (s: string) => `%${s.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

/** Courses du chauffeur par vue (à venir, à traiter, passées), avec recherche et pages de 30 pour l'historique. */
export async function listBookingsView(
  driverId: string,
  opts: { view: BookingView; queue?: BookingQueue; q?: string; page?: number; platform?: PlatformFilter },
  now: Date = new Date(),
): Promise<{ items: BookingSummary[]; hasMore: boolean }> {
  const q = (opts.q ?? "").trim().slice(0, 80);
  const pattern = q === "" ? null : likePattern(q);
  const page = Math.max(opts.page ?? 1, 1);
  const limit = PAGE_SIZE + 1;
  const offset = (page - 1) * PAGE_SIZE;
  const nowIso = now.toISOString();
  const queue = parseBookingQueue(opts.queue);
  const platform = parsePlatformFilter(opts.platform);
  if (platform === "invalid") throw Error("Filtre plateforme invalide");
  const [rows] = await withUser(driverId, (sql) => {
    if (opts.view === "a-traiter") {
      return [sql`SELECT b.id, b.reference, b.pickup_at, b.pickup_address, b.dropoff_address, b.status, pv.total_cents, c.full_name AS client_name, b.platform, b.file_number, b.channel,
               CASE WHEN b.owner_driver_id = ${driverId} THEN b.platform_ref ELSE NULL END AS platform_ref,
               true AS is_owner, NULL::integer AS share_commission_bp
        FROM app.bookings b
        LEFT JOIN app.price_versions pv ON pv.id = b.price_version_id
        LEFT JOIN app.clients c ON c.id = b.client_id
        WHERE b.owner_driver_id = ${driverId} AND b.status IN ('draft', 'quoted') AND b.pickup_at > ${nowIso}
          AND CASE ${queue}::text
            WHEN 'web' THEN b.status = 'draft' AND b.channel IN ('page','qr')
            WHEN 'devis' THEN b.status = 'quoted'
            WHEN 'brouillons' THEN b.status = 'draft' AND COALESCE(b.channel, '') NOT IN ('page','qr')
            ELSE true
          END
          AND (${platform}::text = 'all' OR (b.owner_driver_id = ${driverId} AND
            ((${platform}::text = 'platforms' AND b.platform IS NOT NULL) OR b.platform::text = ${platform})))
          AND (${pattern}::text IS NULL OR b.reference ILIKE ${pattern} OR c.full_name ILIKE ${pattern} OR b.pickup_address ILIKE ${pattern} OR b.dropoff_address ILIKE ${pattern}
            OR (b.owner_driver_id = ${driverId} AND b.platform_ref ILIKE ${pattern}))
        ORDER BY CASE WHEN b.status = 'draft' AND b.channel IN ('page','qr') THEN 0
                      WHEN b.status = 'draft' THEN 1 ELSE 2 END, b.pickup_at ASC, b.id ASC
        LIMIT ${limit} OFFSET ${offset}`];
    }
    if (opts.view === "passees") {
      return [sql`SELECT b.id, b.reference, b.pickup_at, b.pickup_address, b.dropoff_address, b.status, pv.total_cents, c.full_name AS client_name, b.platform, b.file_number, b.channel,
               CASE WHEN b.owner_driver_id = ${driverId} THEN b.platform_ref ELSE NULL END AS platform_ref,
               b.owner_driver_id = ${driverId} AS is_owner,
               (SELECT s.commission_bp FROM app.shares s WHERE s.booking_id = b.id AND s.status = 'accepted') AS share_commission_bp
        FROM app.bookings b
        LEFT JOIN app.price_versions pv ON pv.id = b.price_version_id
        LEFT JOIN app.clients c ON c.id = b.client_id
        WHERE (b.owner_driver_id = ${driverId} OR b.assigned_driver_id = ${driverId}) AND (b.status IN ('completed','cancelled','no_show')
            OR (b.pickup_at < ${nowIso} AND b.status NOT IN ('en_route','arrived','on_board')))
          AND (${platform}::text = 'all' OR (b.owner_driver_id = ${driverId} AND
            ((${platform}::text = 'platforms' AND b.platform IS NOT NULL) OR b.platform::text = ${platform})))
          AND (${pattern}::text IS NULL OR b.reference ILIKE ${pattern} OR c.full_name ILIKE ${pattern} OR b.pickup_address ILIKE ${pattern} OR b.dropoff_address ILIKE ${pattern}
            OR (b.owner_driver_id = ${driverId} AND b.platform_ref ILIKE ${pattern}))
        ORDER BY b.pickup_at DESC, b.id DESC
        LIMIT ${limit} OFFSET ${offset}`];
    }
    return [sql`SELECT b.id, b.reference, b.pickup_at, b.pickup_address, b.dropoff_address, b.status, pv.total_cents, c.full_name AS client_name, b.platform, b.file_number, b.channel,
               CASE WHEN b.owner_driver_id = ${driverId} THEN b.platform_ref ELSE NULL END AS platform_ref,
               b.owner_driver_id = ${driverId} AS is_owner,
               (SELECT s.commission_bp FROM app.shares s WHERE s.booking_id = b.id AND s.status = 'accepted') AS share_commission_bp
        FROM app.bookings b
        LEFT JOIN app.price_versions pv ON pv.id = b.price_version_id
        LEFT JOIN app.clients c ON c.id = b.client_id
        WHERE (b.owner_driver_id = ${driverId} OR b.assigned_driver_id = ${driverId}) AND (b.status IN ('en_route', 'arrived', 'on_board')
            OR (b.status IN ('confirmed', 'accepted') AND b.pickup_at >= ${nowIso}))
          AND (${platform}::text = 'all' OR (b.owner_driver_id = ${driverId} AND
            ((${platform}::text = 'platforms' AND b.platform IS NOT NULL) OR b.platform::text = ${platform})))
          AND (${pattern}::text IS NULL OR b.reference ILIKE ${pattern} OR c.full_name ILIKE ${pattern} OR b.pickup_address ILIKE ${pattern} OR b.dropoff_address ILIKE ${pattern}
            OR (b.owner_driver_id = ${driverId} AND b.platform_ref ILIKE ${pattern}))
        ORDER BY b.pickup_at ASC, b.id ASC
        LIMIT ${limit} OFFSET ${offset}`];
  });
  const all = (rows as Row[]).map(toSummary);
  return { items: all.slice(0, PAGE_SIZE), hasMore: all.length > PAGE_SIZE };
}

export async function getBooking(driverId: string, id: string): Promise<BookingDetail | null> {
  if (!UUID.test(id)) return null;
  const [rows, passenger, options, vehicles] = await withUser(driverId, (sql) => [
    sql`SELECT b.id, b.reference, b.pickup_at, b.pickup_address, b.dropoff_address, b.status, b.passengers, b.luggage, b.driver_notes,
               b.source, b.channel, b.owner_driver_id, b.assigned_driver_id, b.client_message,
               CASE WHEN b.owner_driver_id = ${driverId} THEN c.email ELSE NULL END AS client_email, b.partner_id, b.partner_commission_bp, b.tracking_token,
               (SELECT pa.name FROM app.partners pa WHERE pa.id = b.partner_id) AS partner_name,
               pv.total_cents, pv.breakdown, c.full_name AS client_name, b.platform, b.platform_ref, b.file_number,
               ac.name AS assistance_company, b.assistance_paid_on
        FROM app.bookings b
        LEFT JOIN app.price_versions pv ON pv.id = b.price_version_id
        LEFT JOIN app.clients c ON c.id = b.client_id
        LEFT JOIN app.assistance_companies ac ON ac.id = b.assistance_company_id
        WHERE b.id = ${id}`,
    sql`SELECT full_name, phone FROM app.booking_passenger(${id})`,
    sql`SELECT kind, quantity FROM app.booking_options WHERE booking_id = ${id}`,
    sql`SELECT make, model FROM app.vehicles WHERE driver_id = ${driverId} AND is_active ORDER BY created_at LIMIT 1`,
  ]);
  const r = (rows as (Row & { passengers: number; luggage: number; driver_notes: string | null; source: string; owner_driver_id: string; assigned_driver_id?: string | null; client_message?: string | null; client_email?: string | null; partner_id?: string | null; partner_name?: string | null; partner_commission_bp?: number | null; tracking_token?: string | null; platform_ref?: string | null; assistance_company?: string | null; assistance_paid_on?: string | Date | null; breakdown: { lines?: QuoteLine[] } | null })[])[0];
  if (!r) return null;
  const p = (passenger as { full_name: string; phone: string | null }[])[0];
  const v = (vehicles as { make: string; model: string }[])[0];
  const opts: Partial<Record<OptionKind, number>> = {};
  for (const o of options as { kind: OptionKind; quantity: number }[]) opts[o.kind] = Number(o.quantity);
  return {
    ...toSummary({ ...r, is_owner: r.owner_driver_id === driverId }),
    passengerName: p?.full_name ?? null,
    passengerPhone: p?.phone ?? null,
    clientEmail: r.owner_driver_id === driverId ? (r.client_email ?? null) : null,
    passengers: Number(r.passengers),
    luggage: Number(r.luggage),
    options: opts,
    lines: r.breakdown?.lines ?? [],
    notes: r.driver_notes,
    vehicleLabel: v ? `${v.make} ${v.model}` : "votre chauffeur",
    source: r.source,
    isOwner: r.owner_driver_id === driverId,
    assignedToMe: r.assigned_driver_id === driverId,
    clientMessage: r.owner_driver_id === driverId ? (r.client_message ?? null) : null,
    partner:
      r.owner_driver_id === driverId && r.partner_id && r.partner_name
        ? { id: r.partner_id, name: r.partner_name, commissionBp: Number(r.partner_commission_bp) }
        : null,
    trackingToken: r.owner_driver_id === driverId ? (r.tracking_token ?? null) : null,
    platformRef: r.platform_ref ?? null,
    assistanceCompany: r.assistance_company ?? null,
    assistancePaidOn: r.assistance_paid_on ? (typeof r.assistance_paid_on === "string" ? r.assistance_paid_on.slice(0, 10) : toParisLocal(r.assistance_paid_on).slice(0, 10)) : null,
  };
}
