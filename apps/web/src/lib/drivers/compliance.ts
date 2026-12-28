/**
 * Mentions du bon de commande qui dépendent du chauffeur (arrêté du 6 août 2025) : ce qui manque, et le formulaire court pour le compléter.
 * Ici on complète, on ne remplace jamais : une valeur déjà saisie se corrige dans « Ma facturation » ou « Mon profil ».
 */
import { normalizePhone } from "@relais/shared";
import { withUser } from "@/lib/db";
import { validSiren } from "@/lib/documents/client-billing";

export type ComplianceField = "address" | "phone" | "siret" | "vtcRegistry";
export type Compliance = {
  /** Champs vides, dans l'ordre du formulaire. */
  empty: ComplianceField[];
  /** Mentions obligatoires absentes, dans une phrase : « il manque… ». */
  missing: string[];
};
export class ComplianceError extends Error {
  constructor(public readonly field: ComplianceField) { super(`Bon de commande : ${field}`); this.name = "ComplianceError"; }
}
type Values = Record<ComplianceField, string | null>;

export function complianceOf(v: Values): Compliance {
  return {
    empty: (["vtcRegistry", "siret", "address", "phone"] as const).filter((k) => !v[k]),
    missing: [!v.vtcRegistry && "ton numéro de registre VTC", !v.siret && "ton SIRET", !v.address && !v.phone && "l’adresse ou le téléphone de ta société"].filter((x): x is string => !!x),
  };
}
export async function getCompliance(driverId: string): Promise<Compliance> {
  const [rows] = await withUser(driverId, (sql) => [sql`SELECT d.billing_address, d.siret, d.vtc_registry, p.phone FROM app.drivers d JOIN app.profiles p ON p.id = d.id WHERE d.id = ${driverId}`]);
  const r = (rows as { billing_address: string | null; siret: string | null; vtc_registry: string | null; phone: string | null }[])[0];
  return complianceOf({ address: r?.billing_address ?? null, siret: r?.siret ?? null, vtcRegistry: r?.vtc_registry ?? null, phone: r?.phone ?? null });
}

/** Seuls les champs demandés sont contrôlés, et tous sont alors obligatoires. */
export function parseCompliance(fields: readonly ComplianceField[], input: Partial<Record<ComplianceField, string>>): Values {
  const get = (k: ComplianceField) => (input[k] ?? "").trim().replace(/\s+/g, " "), out: Values = { address: null, phone: null, siret: null, vtcRegistry: null };
  for (const k of fields) {
    const v = get(k);
    if (k === "vtcRegistry") { const n = v.toUpperCase(); if (n.length < 5 || n.length > 40 || !/\d/.test(n)) throw new ComplianceError(k); out[k] = n; }
    if (k === "siret") { const n = v.replace(/[\s.]/g, ""); if (n.length !== 14 || !validSiren(n)) throw new ComplianceError(k); out[k] = n; }
    if (k === "address") { if (v.length < 5 || v.length > 300) throw new ComplianceError(k); out[k] = v; }
    if (k === "phone") { const n = normalizePhone(v); if (!n) throw new ComplianceError(k); out[k] = n; }
  }
  return out;
}
export async function saveCompliance(driverId: string, input: Partial<Record<ComplianceField, string>>): Promise<Compliance> {
  const v = parseCompliance((await getCompliance(driverId)).empty, input);
  await withUser(driverId, (sql) => [
    sql`UPDATE app.drivers SET billing_address = COALESCE(billing_address, ${v.address}), siret = COALESCE(siret, ${v.siret}), vtc_registry = COALESCE(vtc_registry, ${v.vtcRegistry}) WHERE id = ${driverId}`,
    sql`UPDATE app.profiles SET phone = COALESCE(phone, ${v.phone}) WHERE id = ${driverId}`,
  ]);
  return getCompliance(driverId);
}
