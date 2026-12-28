/** Société à faire figurer sur la facture d'une course, donnée par le client sur son suivi (0119). Recopiée sur la facture, puis effacée. */
import { sqlOwner } from "@/lib/db";

const TOKEN = /^[A-Za-z0-9_-]{24}$/;
export type ClientBilling = { company: string | null; address: string | null; siret: string | null };
const clean = (s: string) => s.trim().replace(/\s+/g, " ");

/** Clé de contrôle d'un SIREN ou SIRET (Luhn). La Poste a ses propres SIRET : seul son SIREN est contrôlé. */
export function validSiren(v: string): boolean {
  const luhn = (s: string) => [...s].reverse().reduce((t, c, i) => { const n = Number(c) * (i % 2 ? 2 : 1); return t + (n > 9 ? n - 9 : n); }, 0) % 10 === 0;
  return /^(\d{9}|\d{14})$/.test(v) && luhn(v.slice(0, 9)) && (v.length === 9 || v.startsWith("356000000") || luhn(v));
}
export function readBilling(company: string, address: string, siret: string): { company: string; address: string; siret: string } | string {
  const c = clean(company), a = clean(address), s = siret.replace(/[\s.]/g, "");
  if (c === "") return { company: "", address: "", siret: "" };
  if (c.length < 2 || c.length > 120) return "Nom de la société : entre 2 et 120 caractères.";
  if (a.length < 5 || a.length > 300) return "Adresse : rue, code postal et ville.";
  if (s !== "" && !validSiren(s)) return "SIREN ou SIRET illisible : 9 ou 14 chiffres.";
  return { company: c, address: a, siret: s };
}
/** null : plus modifiable (course finie ou annulée). */
export async function getClientBilling(token: string): Promise<ClientBilling | null> {
  if (!TOKEN.test(token)) return null;
  const [r] = (await sqlOwner()`SELECT app.public_billing(${token}) AS b`) as { b: ClientBilling | null }[];
  return r?.b ?? null;
}
export async function setClientBilling(token: string, b: { company: string; address: string; siret: string }): Promise<boolean> {
  if (!TOKEN.test(token)) return false;
  const [r] = (await sqlOwner()`SELECT app.public_set_billing(${token}, ${b.company}, ${b.address}, ${b.siret}) AS ok`) as { ok: boolean }[];
  return r?.ok === true;
}
