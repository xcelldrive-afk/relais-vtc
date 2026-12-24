/**
 * Accueil de l'espace chauffeur : la journée, ce qui attend une action, le mois en cours, ce qui manque pour démarrer.
 * Une seule transaction sous RLS ; jour et mois au fuseau de Paris.
 */
import { toParisLocal } from "@relais/shared";
import type { AgendaRide } from "@/lib/bookings/agenda";
import { toSummary, type BookingSummary, type Row } from "@/lib/bookings/list";
import { withUser } from "@/lib/db";

export type Dashboard = {
  today: (AgendaRide & {networkPending?:boolean})[];
  nextRide: BookingSummary | null;
  pendingRequests: number;
  webRequests: number;
  openQuotes: number;
  month: { rides: number; invoicedCents: number };
  setup: { tariff: boolean; billing: boolean; vehicle: boolean; feed: boolean };
};

export async function getDashboard(driverId: string, now: Date = new Date(), pilot = false): Promise<Dashboard> {
  const day = toParisLocal(now).slice(0, 10);
  const monthStart = `${day.slice(0, 7)}-01`;
  const nowIso = now.toISOString();
  const [today, counts, month, setup, next] = await withUser(driverId, (sql) => [
    sql`SELECT b.id, b.reference, b.pickup_at, b.pickup_address, b.dropoff_address, b.status, pv.total_cents, pv.duration_s,
               c.full_name AS client_name, b.platform, b.file_number, b.owner_driver_id = ${driverId} AS is_owner,
               COALESCE(b.assigned_driver_id, b.owner_driver_id) = ${driverId} AS driven_by_me,
               (${pilot}::boolean AND b.status='confirmed' AND b.assigned_driver_id IS NULL AND app.booking_network_requested(b.id) IS TRUE) AS network_pending,
               (SELECT s.commission_bp FROM app.shares s WHERE s.booking_id = b.id AND s.status = 'accepted') AS share_commission_bp
        FROM app.bookings b
        LEFT JOIN app.price_versions pv ON pv.id = b.price_version_id
        LEFT JOIN app.clients c ON c.id = b.client_id
        WHERE (b.owner_driver_id = ${driverId} OR b.assigned_driver_id = ${driverId})
          AND b.status <> 'cancelled'
          AND b.pickup_at >= (${day}::date::timestamp AT TIME ZONE 'Europe/Paris')
          AND b.pickup_at <  ((${day}::date + 1)::timestamp AT TIME ZONE 'Europe/Paris')
        ORDER BY b.pickup_at LIMIT 50`,
    sql`SELECT count(*) FILTER (WHERE b.status = 'draft') AS pending,
               count(*) FILTER (WHERE b.status = 'draft' AND b.channel IN ('page','qr')) AS pending_web,
               count(*) FILTER (WHERE b.status = 'quoted') AS quotes
        FROM app.bookings b
        WHERE b.owner_driver_id = ${driverId} AND b.status IN ('draft','quoted') AND b.pickup_at > ${nowIso}`,
    sql`SELECT
          (SELECT count(*) FROM app.bookings b
            WHERE COALESCE(b.assigned_driver_id, b.owner_driver_id) = ${driverId} AND b.status = 'completed'
              AND b.pickup_at >= (${monthStart}::date::timestamp AT TIME ZONE 'Europe/Paris')
              AND b.pickup_at <  ((${monthStart}::date + interval '1 month')::timestamp AT TIME ZONE 'Europe/Paris')) AS rides,
          (SELECT sum(d.amount_cents) FROM app.documents d
            WHERE d.issuer_driver_id = ${driverId} AND d.kind = 'facture'
              AND d.issued_at >= (${monthStart}::date::timestamp AT TIME ZONE 'Europe/Paris')
              AND d.issued_at <  ((${monthStart}::date + interval '1 month')::timestamp AT TIME ZONE 'Europe/Paris')) AS invoiced`,
    sql`SELECT
          EXISTS (SELECT 1 FROM app.driver_tariffs t WHERE t.driver_id = ${driverId}) AS tariff,
          EXISTS (SELECT 1 FROM app.drivers d WHERE d.id = ${driverId} AND d.billing_address IS NOT NULL AND d.siret IS NOT NULL
                    AND d.vat_regime IS NOT NULL AND d.vtc_registry IS NOT NULL AND (d.vat_regime = 'franchise' OR d.vat_number IS NOT NULL)) AS billing,
          EXISTS (SELECT 1 FROM app.vehicles v WHERE v.driver_id = ${driverId} AND v.is_active AND v.plate IS NOT NULL) AS vehicle,
          EXISTS (SELECT 1 FROM app.calendar_feed_state()) AS feed`,
    sql`SELECT b.id, b.reference, b.pickup_at, b.pickup_address, b.dropoff_address, b.status, pv.total_cents,
               NULL AS client_name, b.platform, b.file_number, b.owner_driver_id = ${driverId} AS is_owner,
               (SELECT s.commission_bp FROM app.shares s WHERE s.booking_id = b.id AND s.status = 'accepted') AS share_commission_bp
        FROM app.bookings b
        LEFT JOIN app.price_versions pv ON pv.id = b.price_version_id
        WHERE COALESCE(b.assigned_driver_id, b.owner_driver_id) = ${driverId}
          AND (NOT ${pilot}::boolean OR b.assigned_driver_id IS NOT NULL OR app.booking_network_requested(b.id) IS FALSE)
          AND (b.status IN ('en_route', 'arrived', 'on_board')
               OR (b.status IN ('confirmed', 'accepted') AND b.pickup_at >= ${nowIso}))
        ORDER BY CASE WHEN b.status IN ('en_route', 'arrived', 'on_board') THEN 0 ELSE 1 END, b.pickup_at, b.id
        LIMIT 1`,
  ]);
  const c = (counts as { pending: string | number; pending_web?: string | number; quotes: string | number }[])[0];
  const m = (month as { rides: string | number; invoiced: string | number | null }[])[0];
  const s = (setup as Dashboard["setup"][])[0];
  const nextRow = (next as Row[] | undefined)?.[0];
  return {
    nextRide: nextRow ? toSummary(nextRow) : null,
    today: (today as (Row & { duration_s: number | string | null; network_pending?:boolean; driven_by_me?:boolean })[]).map((r) => ({
      ...toSummary(r),
      ...(typeof r.driven_by_me==="boolean"?{drivenByMe:r.driven_by_me}:{}),
      ...(r.network_pending===true?{networkPending:true}:{}),
      durationS: r.duration_s === null || r.duration_s === undefined ? null : Number(r.duration_s),
    })),
    pendingRequests: Number(c?.pending ?? 0),
    webRequests: Number(c?.pending_web ?? 0),
    openQuotes: Number(c?.quotes ?? 0),
    month: { rides: Number(m?.rides ?? 0), invoicedCents: Number(m?.invoiced ?? 0) },
    setup: { tariff: !!s?.tariff, billing: !!s?.billing, vehicle: !!s?.vehicle, feed: !!s?.feed },
  };
}
