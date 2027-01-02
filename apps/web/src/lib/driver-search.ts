/** Recherche unique du chauffeur : courses de toutes dates, clients, documents et pages de l'appli. Lue sous RLS. */
import { withUser } from "@/lib/db";
import { toSummary, type BookingSummary, type Row as RideRow } from "@/lib/bookings/list";
import type { DocumentKind } from "@/lib/documents/list";
import { DRIVER_MAIN, DRIVER_TOOL_GROUPS } from "@/lib/pilot-workspace-tools";

const MAX = 10;
export const MIN_LENGTH = 2;
export type FoundClient = { id: string; name: string; company: string | null; phone: string | null };
export type FoundDocument = { id: string; kind: DocumentKind; title: string | null; number: string | null; issuedAt: Date | null; who: string; href: string };
export type SearchResult = { rides: BookingSummary[]; clients: FoundClient[]; documents: FoundDocument[]; pages: { href: string; label: string }[]; more: { rides: boolean; clients: boolean; documents: boolean } };

const fold = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[œŒ]/g, "oe").replace(/’/g, "'").toLowerCase().replace(/(^|\s)[ld]'(?=\S)/g, "$1"); // « l'aéroport » cherche « aeroport »
export const cleanQuery = (v: unknown) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, 80) : "");

/** Un motif par mot : tous doivent être présents, dans n'importe quel ordre. % et _ sont du texte. */
export function searchWords(q: string): string[] {
  return fold(q).split(" ").filter(Boolean).slice(0, 6).map((w) => `%${w.replace(/[\\%_]/g, (c) => `\\${c}`)}%`);
}
/** « 06 12 34 » retrouve « +33612… » : chiffres seuls, sans l'indicatif ni le zéro de tête. */
export function phoneDigits(q: string): string | null {
  if (!/^\+?[\d\s.()/-]+$/.test(q)) return null;
  const d = q.replace(/\D/g, "").replace(/^(0033|33|0)/, "");
  return d.length >= 4 ? `%${d}%` : null;
}

const PAGES = [...DRIVER_MAIN, ...DRIVER_TOOL_GROUPS.flatMap((g) => g.links)];
export function findPages(q: string): { href: string; label: string }[] {
  const words = fold(q).split(" ").filter((w) => w.length > 1);
  return words.length ? PAGES.filter((p) => words.every((w) => fold(p.label).includes(w))).map(({ href, label }) => ({ href, label })).slice(0, 5) : [];
}

export async function searchDriver(driverId: string, query: string, now: Date = new Date()): Promise<SearchResult> {
  const q = cleanQuery(query);
  if (q.length < MIN_LENGTH) return { rides: [], clients: [], documents: [], pages: [], more: { rides: false, clients: false, documents: false } };
  const words = searchWords(q), phone = phoneDigits(q), limit = MAX + 1;
  const [rides, clients, documents] = await withUser(driverId, (sql) => [
    sql`SELECT b.id, b.reference, b.pickup_at, b.pickup_address, b.dropoff_address, b.status, pv.total_cents, c.full_name AS client_name, b.platform, b.file_number, b.owner_driver_id = ${driverId} AS is_owner,
               (SELECT s.commission_bp FROM app.shares s WHERE s.booking_id = b.id AND s.status = 'accepted') AS share_commission_bp
        FROM app.bookings b LEFT JOIN app.price_versions pv ON pv.id = b.price_version_id LEFT JOIN app.clients c ON c.id = b.client_id LEFT JOIN app.booking_passengers p ON p.booking_id = b.id
        WHERE (b.owner_driver_id = ${driverId} OR b.assigned_driver_id = ${driverId})
          AND (replace(public.unaccent(lower(concat_ws(' ', b.reference, c.full_name, c.company, p.full_name, b.pickup_address, b.dropoff_address, b.file_number, b.platform_ref))), '’', '''') LIKE ALL (${words}::text[])
               OR (${phone}::text IS NOT NULL AND (regexp_replace(c.phone, '\\D', '', 'g') LIKE ${phone} OR regexp_replace(p.phone, '\\D', '', 'g') LIKE ${phone})))
        ORDER BY abs(extract(epoch FROM b.pickup_at - ${now.toISOString()}::timestamptz)) LIMIT ${limit}`,
    sql`SELECT c.id, c.full_name, c.company, c.phone FROM app.clients c
        WHERE c.owner_driver_id = ${driverId}
          AND (replace(public.unaccent(lower(concat_ws(' ', c.full_name, c.company, c.email))), '’', '''') LIKE ALL (${words}::text[]) OR (${phone}::text IS NOT NULL AND regexp_replace(c.phone, '\\D', '', 'g') LIKE ${phone}))
        ORDER BY c.full_name LIMIT ${limit}`,
    sql`SELECT * FROM (
          SELECT d.id, d.kind::text AS kind, d.title, d.number, d.issued_at, d.recipient_label AS who, false AS free FROM app.documents d JOIN app.bookings b ON b.id = d.booking_id
          WHERE (d.issuer_driver_id = ${driverId}::uuid OR b.owner_driver_id = ${driverId}::uuid)
            AND public.unaccent(lower(concat_ws(' ', d.number, d.recipient_label, b.reference))) LIKE ALL (${words}::text[])
          UNION ALL
          SELECT f.id, f.kind::text, NULL, f.number, f.issued_at, f.client_name, true FROM app.free_documents f
          WHERE f.driver_id = ${driverId} AND public.unaccent(lower(concat_ws(' ', f.number, f.client_name, f.order_ref))) LIKE ALL (${words}::text[])
        ) x ORDER BY x.issued_at DESC NULLS FIRST LIMIT ${limit}`,
  ]);
  const found = (clients as { id: string; full_name: string; company: string | null; phone: string | null }[]), docs = documents as { id: string; kind: DocumentKind; title: string | null; number: string | null; issued_at: string | null; who: string; free: boolean }[];
  return {
    rides: (rides as RideRow[]).slice(0, MAX).map(toSummary),
    clients: found.slice(0, MAX).map((c) => ({ id: c.id, name: c.full_name, company: c.company, phone: c.phone })),
    documents: docs.slice(0, MAX).map((d) => ({ id: d.id, kind: d.kind, title: d.title, number: d.number, issuedAt: d.issued_at ? new Date(d.issued_at) : null, who: d.who, href: d.free ? `/espace/documents/libre/${d.id}` : `/espace/documents/${d.id}/pdf` })),
    pages: findPages(q),
    more: { rides: rides!.length > MAX, clients: found.length > MAX, documents: docs.length > MAX },
  };
}
