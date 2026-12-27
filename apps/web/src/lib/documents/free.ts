/** Devis, factures et avoirs libres du chauffeur (0094). La base valide, numérote et fige ; ici, saisie et lecture. */
import { type FreeLine } from "@relais/shared";
import { sqlOwner, withUser } from "@/lib/db";
import { decodeLogo, type Logo, type Seller } from "./letterhead";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TOKEN = /^[A-Za-z0-9_-]{32}$/;

export type FreeKind = "devis" | "facture" | "avoir";
export type FreeDocument = {
  id: string; kind: FreeKind; number: string | null; clientId: string | null; bookingId: string | null; sourceId: string | null;
  clientName: string; clientAddress: string | null; clientPro: boolean; clientSiret: string | null; clientVat: string | null; orderRef: string | null;
  serviceOn: string | null; lines: FreeLine[]; validDays: number; dueDays: number; note: string | null;
  htCents: number; vatCents: number; ttcCents: number; seller: Seller | null; testMode: boolean; shareToken: string | null;
  issuedAt: Date | null; paidOn: string | null; acceptedAt: Date | null; acceptedName: string | null; createdAt: Date;
};
type Row = Record<string, unknown>;
// Dates sans heure : lues en texte (service_day, paid_day), jamais en Date, pour qu'aucun fuseau ne décale le jour.
const day = (v: unknown): string | null => (typeof v === "string" ? v.slice(0, 10) : null);
const text = (v: unknown) => (v == null ? null : String(v));
const at = (v: unknown) => (v == null ? null : new Date(v as string));

function toDocument(r: Row): FreeDocument {
  return {
    id: String(r.id), kind: r.kind as FreeKind, number: text(r.number), clientId: text(r.client_id), bookingId: text(r.booking_id), sourceId: text(r.source_id),
    clientName: String(r.client_name), clientAddress: text(r.client_address), clientPro: r.client_pro === true, clientSiret: text(r.client_siret), clientVat: text(r.client_vat), orderRef: text(r.order_ref),
    serviceOn: day(r.service_day), lines: r.lines as FreeLine[], validDays: Number(r.valid_days), dueDays: Number(r.due_days), note: text(r.note),
    htCents: Number(r.ht_cents), vatCents: Number(r.vat_cents), ttcCents: Number(r.ttc_cents), seller: (r.seller as Seller | null) ?? null, testMode: r.test_mode !== false, shareToken: text(r.share_token),
    issuedAt: at(r.issued_at), paidOn: day(r.paid_day), acceptedAt: at(r.accepted_at), acceptedName: text(r.accepted_name), createdAt: new Date(r.created_at as string),
  };
}

export type FreeState = "brouillon" | "expire" | "accepte" | "attente" | "impayee" | "retard" | "payee" | "annulee" | "avoir";
export const addDays = (d: Date, n: number) => new Date(d.getTime() + n * 86_400_000);
export const validUntil = (d: FreeDocument) => (d.kind === "devis" ? addDays(d.issuedAt ?? new Date(), d.validDays) : null);
export const dueOn = (d: FreeDocument) => (d.kind === "facture" ? addDays(d.issuedAt ?? new Date(), d.dueDays) : null);
export function freeState(d: FreeDocument, credited: boolean, now: Date = new Date()): FreeState {
  if (!d.number) return "brouillon";
  if (d.kind === "avoir") return "avoir";
  if (d.kind === "devis") return d.acceptedAt ? "accepte" : validUntil(d)! < now ? "expire" : "attente";
  if (credited) return "annulee";
  if (d.paidOn) return "payee";
  return d.dueDays > 0 && addDays(dueOn(d)!, 1) < now ? "retard" : "impayee";
}

export async function getFreeDocument(driverId: string, id: string): Promise<{ doc: FreeDocument; related: { id: string; kind: FreeKind; number: string | null }[]; source: { id: string; kind: FreeKind; number: string | null } | null } | null> {
  if (!UUID.test(id)) return null;
  const [rows, related] = await withUser(driverId, (sql) => [
    sql`SELECT *, service_on::text AS service_day, paid_on::text AS paid_day FROM app.free_documents WHERE id = ${id}`,
    sql`SELECT x.id, x.kind, x.number, x.source_id FROM app.free_documents x WHERE x.source_id = ${id} OR x.id = (SELECT source_id FROM app.free_documents WHERE id = ${id})`,
  ]);
  const r = (rows as Row[])[0];
  if (!r) return null;
  const links = (related as { id: string; kind: FreeKind; number: string | null; source_id: string | null }[]);
  return { doc: toDocument(r), related: links.filter((l) => l.source_id === id), source: links.find((l) => l.id === r.source_id) ?? null };
}

export type FreeSummary = { doc: FreeDocument; state: FreeState };
/** Tous les documents du chauffeur, du plus récent au plus ancien (300 au plus). */
export async function listFreeDocuments(driverId: string, now: Date = new Date()): Promise<FreeSummary[]> {
  const [rows] = await withUser(driverId, (sql) => [sql`
    SELECT f.*, f.service_on::text AS service_day, f.paid_on::text AS paid_day, EXISTS (SELECT 1 FROM app.free_documents c WHERE c.source_id = f.id AND c.kind = 'avoir') AS credited
    FROM app.free_documents f ORDER BY COALESCE(f.issued_at, f.created_at) DESC LIMIT 300`]);
  return (rows as Row[]).map((r) => { const doc = toDocument(r); return { doc, state: freeState(doc, r.credited === true, now) }; });
}

/** En-tête imprimé sur un brouillon : celui d'aujourd'hui. Un document émis garde le sien. */
export async function getCurrentSeller(driverId: string): Promise<{ seller: Seller; logo: Logo | null } | null> {
  const [rows] = await withUser(driverId, (sql) => [sql`
    SELECT d.company_name AS name, d.billing_address AS address, d.siret, d.vat_regime AS "vatRegime", d.vat_number AS "vatNumber", d.vtc_registry AS "vtcRegistry", l.legal_form AS "legalForm",
           l.owner_name AS "ownerName", l.capital, l.rcs, l.phone, l.email, l.website, l.iban, l.footer, encode(l.logo, 'base64') AS logo, l.logo_type
    FROM app.drivers d LEFT JOIN app.driver_letterheads l ON l.driver_id = d.id WHERE d.id = ${driverId}`]);
  const r = (rows as (Seller & { logo: string | null; logo_type: string | null })[])[0];
  if (!r) return null;
  const { logo, logo_type, ...seller } = r;
  return { seller, logo: decodeLogo(logo, logo_type) };
}

export type BillingClient = { id: string; name: string; address: string; pro: boolean; siret: string; vat: string };
/** Clients du chauffeur, avec les coordonnées de facturation de leur dernier devis ou facture. */
export async function listBillingClients(driverId: string): Promise<BillingClient[]> {
  const [rows] = await withUser(driverId, (sql) => [sql`
    SELECT c.id, COALESCE(f.client_name, c.company, c.full_name) AS name, f.client_address, COALESCE(f.client_pro, c.company IS NOT NULL) AS pro, f.client_siret, f.client_vat
    FROM app.clients c LEFT JOIN LATERAL (SELECT * FROM app.free_documents x WHERE x.client_id = c.id ORDER BY x.updated_at DESC LIMIT 1) f ON true
    WHERE c.owner_driver_id = ${driverId} ORDER BY name LIMIT 500`]);
  return (rows as Row[]).map((r) => ({ id: String(r.id), name: String(r.name), address: text(r.client_address) ?? "", pro: r.pro === true, siret: text(r.client_siret) ?? "", vat: text(r.client_vat) ?? "" }));
}
export async function bookingClientId(driverId: string, bookingId: string): Promise<string | null> {
  if (!UUID.test(bookingId)) return null;
  const [rows] = await withUser(driverId, (sql) => [sql`SELECT client_id FROM app.bookings WHERE id = ${bookingId} AND owner_driver_id = ${driverId}`]);
  return text((rows as Row[])[0]?.client_id);
}

/** Ce qui manque pour émettre, en clair. Mêmes conditions que la base. */
export function missingForIssue(s: Seller): string[] {
  return [
    !s.address && "l'adresse de ta société", !s.siret && "ton SIRET", !s.vatRegime && "ton régime de TVA", s.vatRegime === "assujetti" && !s.vatNumber && "ton numéro de TVA",
    !s.legalForm && "ta forme juridique", s.legalForm === "EI" && !s.ownerName && "ton nom et ton prénom", !!s.legalForm && s.legalForm !== "EI" && !s.capital && "le capital de ta société",
  ].filter((x): x is string => !!x);
}

export type FreeInput = {
  kind: "devis" | "facture"; clientId: string; bookingId: string; clientName: string; clientAddress: string; clientPro: boolean; clientSiret: string; clientVat: string; orderRef: string;
  serviceOn: string; lines: FreeLine[]; validDays: number; dueDays: number; note: string;
};
export type FreeReason = "client" | "address" | "siret" | "vat" | "date" | "lines" | "terms" | "note" | "issued" | "not_found" | "seller" | "total" | "invoice" | "limit" | "expired" | "name";
export class FreeDocumentError extends Error {
  constructor(public readonly reason: FreeReason) {
    super(`Document : ${reason}`);
    this.name = "FreeDocumentError";
  }
}
const CODES: Record<string, FreeReason> = { P0094: "issued", P0095: "seller", P0096: "total", P0097: "invoice", P0002: "not_found", "22023": "lines", "42501": "not_found" };
async function guarded<T>(run: () => Promise<T>, codes: Record<string, FreeReason> = {}): Promise<T> {
  try {
    return await run();
  } catch (e) {
    const reason = { ...CODES, ...codes }[(e as { code?: string }).code ?? ""];
    if (reason) throw new FreeDocumentError(reason);
    throw e;
  }
}

/** Contrôles de saisie, dans l'ordre du formulaire. */
export function parseFree(i: FreeInput): FreeInput {
  const t = (v: string) => v.trim().replace(/[ \t]+/g, " ");
  const siret = i.clientSiret.replace(/\s/g, ""), vat = i.clientVat.replace(/\s/g, "").toUpperCase();
  const clientName = t(i.clientName), clientAddress = t(i.clientAddress), orderRef = t(i.orderRef), note = i.note.trim();
  if (clientName.length < 2 || clientName.length > 160 || (i.clientId && !UUID.test(i.clientId))) throw new FreeDocumentError("client");
  if (clientAddress && (clientAddress.length < 5 || clientAddress.length > 300)) throw new FreeDocumentError("address");
  if (i.clientPro && siret && !/^(\d{9}|\d{14})$/.test(siret)) throw new FreeDocumentError("siret");
  if (i.clientPro && vat && !/^[A-Z]{2}[A-Z0-9]{2,13}$/.test(vat)) throw new FreeDocumentError("vat");
  if (i.serviceOn && (!/^20\d\d-\d\d-\d\d$/.test(i.serviceOn) || Number.isNaN(Date.parse(i.serviceOn)))) throw new FreeDocumentError("date");
  if (i.lines.length < 1 || i.lines.length > 30 || i.lines.some((l) => l.label.trim().length < 2 || l.label.trim().length > 300 || !Number.isInteger(l.qty) || l.qty < 1 || l.qty > 9_999_999
    || !Number.isInteger(l.unit) || Math.abs(l.unit) > 99_999_999 || ![0, 1000, 2000].includes(l.vat))) throw new FreeDocumentError("lines");
  if (!Number.isInteger(i.validDays) || i.validDays < 1 || i.validDays > 180 || !Number.isInteger(i.dueDays) || i.dueDays < 0 || i.dueDays > 60 || orderRef.length > 60) throw new FreeDocumentError("terms");
  if (note.length > 1000) throw new FreeDocumentError("note");
  return { ...i, clientName, clientAddress, clientSiret: i.clientPro ? siret : "", clientVat: i.clientPro ? vat : "", orderRef, note, lines: i.lines.map((l) => ({ ...l, label: l.label.trim() })) };
}

const scalar = (rows: unknown) => String(Object.values((rows as Row[])[0]!)[0]);
export async function saveFreeDocument(driverId: string, id: string | null, input: FreeInput): Promise<string> {
  const p = parseFree(input);
  if (id && !UUID.test(id)) throw new FreeDocumentError("not_found");
  return guarded(async () => scalar((await withUser(driverId, (sql) => [sql`SELECT app.save_free_document(${id}::uuid, ${JSON.stringify(p)}::jsonb)`]))[0]), { P0001: "limit" });
}
const act = (fn: "issue" | "delete" | "invoice" | "credit") => (driverId: string, id: string): Promise<string> => {
  if (!UUID.test(id)) return Promise.reject(new FreeDocumentError("not_found"));
  return guarded(async () => scalar((await withUser(driverId, (sql) => [
    fn === "issue" ? sql`SELECT app.issue_free_document(${id})` : fn === "delete" ? sql`SELECT app.delete_free_draft(${id})` : fn === "invoice" ? sql`SELECT app.quote_to_invoice(${id})` : sql`SELECT app.credit_free_invoice(${id})`,
  ]))[0]));
};
export const issueFreeDocument = act("issue"), deleteFreeDraft = act("delete"), quoteToInvoice = act("invoice"), creditFreeInvoice = act("credit");
export async function setFreeInvoicePaid(driverId: string, id: string, on: string | null): Promise<void> {
  if (!UUID.test(id) || (on !== null && !/^20\d\d-\d\d-\d\d$/.test(on))) throw new FreeDocumentError("not_found");
  await guarded(async () => void (await withUser(driverId, (sql) => [sql`SELECT app.set_free_invoice_paid(${id}, ${on}::date)`])));
}

/** Document vu par le client avec son lien privé. */
export async function getPublicFreeDocument(token: string): Promise<{ doc: FreeDocument; logo: Logo | null } | null> {
  if (!TOKEN.test(token)) return null;
  const [r] = (await sqlOwner()`
    SELECT f.*, f.service_on::text AS service_day, f.paid_on::text AS paid_day, encode(l.logo, 'base64') AS logo, l.logo_type FROM app.public_free_document(${token}) f LEFT JOIN app.driver_letterheads l ON l.driver_id = f.driver_id`) as Row[];
  return r ? { doc: toDocument(r), logo: decodeLogo(text(r.logo), text(r.logo_type)) } : null;
}
export async function acceptFreeQuote(token: string, name: string): Promise<void> {
  if (!TOKEN.test(token)) throw new FreeDocumentError("not_found");
  await guarded(async () => void (await sqlOwner()`SELECT app.accept_free_quote(${token}, ${name})`), { P0001: "expired", "22023": "name" });
}
