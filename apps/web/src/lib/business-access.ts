import "server-only";
/** Demande d'accès d'une société : elle se présente, XCELL vérifie et décide (migration 0099). */
import { normalizePhone } from "@relais/shared";
import { withUser } from "@/lib/db";

export type AccessRequest = { company: string; siret: string; contactName: string; phone: string; status: "pending" | "approved" | "declined"; note: string | null };
export type PendingAccess = { userId: string; version: string; company: string; siret: string; contactName: string; email: string; phone: string; requestedAt: Date; sameOrg: { id: string; name: string } | null };

/** 14 chiffres et clé de contrôle (Luhn). La Poste (356 000 000) suit une autre règle : somme des chiffres multiple de 5. */
export function cleanSiret(raw: string): string | null {
  const s = raw.replace(/[\s.\u00a0-]/g, "");
  if (!/^\d{14}$/.test(s) || /^0+$/.test(s)) return null;
  const digits = [...s].map(Number);
  if (s.startsWith("356000000") && digits.reduce((a, d) => a + d, 0) % 5 === 0) return s;
  const sum = digits.reduce((a, d, i) => { const x = i % 2 === 0 ? d * 2 : d; return a + (x > 9 ? x - 9 : x); }, 0);
  return sum % 10 === 0 ? s : null;
}

export class AccessError extends Error {
  constructor(public readonly reason: "company" | "siret" | "contact" | "phone") { super(reason); this.name = "AccessError"; }
}

export async function requestAccess(user: { id: string; email: string }, raw: { company: string; siret: string; contactName: string; phone: string }): Promise<void> {
  const company = raw.company.trim(), contact = raw.contactName.trim(), siret = cleanSiret(raw.siret), phone = normalizePhone(raw.phone);
  if (company.length < 2 || company.length > 100) throw new AccessError("company");
  if (!siret) throw new AccessError("siret");
  if (contact.length < 2 || contact.length > 120) throw new AccessError("contact");
  if (!phone) throw new AccessError("phone");
  await withUser(user.id, (sql) => [sql`SELECT app.business_request_access(${company}, ${siret}, ${contact}, ${user.email}, ${phone})`]);
}

export async function myAccessRequest(userId: string): Promise<AccessRequest | null> {
  const [rows] = await withUser(userId, (sql) => [sql`SELECT * FROM app.my_business_request()`]);
  const r = (rows as { company: string; siret: string; contact_name: string; phone: string; status: AccessRequest["status"]; note: string | null }[])[0];
  return r ? { company: r.company, siret: r.siret, contactName: r.contact_name, phone: r.phone, status: r.status, note: r.note } : null;
}

export async function listAccessRequests(adminId: string): Promise<PendingAccess[]> {
  const [rows] = await withUser(adminId, (sql) => [sql`SELECT * FROM app.admin_business_requests()`]);
  type R = { user_id: string; version: string; company: string; siret: string; contact_name: string; email: string; phone: string; requested_at: string | Date; same_org: string | null; same_org_name: string | null };
  return (rows as R[]).map((r) => ({ userId: r.user_id, version: r.version, company: r.company, siret: r.siret, contactName: r.contact_name, email: r.email, phone: r.phone, requestedAt: new Date(r.requested_at), sameOrg: r.same_org ? { id: r.same_org, name: r.same_org_name ?? "" } : null }));
}
