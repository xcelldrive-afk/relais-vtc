/** En-tête du chauffeur : coordonnées de sa société, IBAN et logo imprimés sur ses devis et factures (0094). */
import { parseIban } from "@relais/shared";
import { withUser } from "@/lib/db";

export const LEGAL_FORMS = ["EI", "EURL", "SARL", "SASU", "SAS"] as const;
export type LegalForm = (typeof LEGAL_FORMS)[number];
export type Letterhead = Record<"ownerName" | "capital" | "rcs" | "phone" | "email" | "website" | "iban" | "footer", string | null> & { legalForm: LegalForm | null };
export type Seller = Letterhead & {
  name: string; address: string | null; siret: string | null; vatRegime: "franchise" | "assujetti" | null; vatNumber: string | null; vtcRegistry: string | null;
};
export type Logo = { bytes: Uint8Array; type: "image/png" | "image/jpeg" };

export type LetterheadField = keyof Letterhead;
export class LetterheadError extends Error {
  constructor(public readonly field: LetterheadField | "logo") {
    super(`En-tête : ${field}`);
    this.name = "LetterheadError";
  }
}

const clean = (v: string | undefined) => (v ?? "").trim().replace(/\s+/g, " ");
export function parseLetterhead(input: Partial<Record<LetterheadField, string>>): Letterhead {
  const text = (k: LetterheadField, min: number, max: number) => {
    const v = clean(input[k]);
    if (v && (v.length < min || v.length > max)) throw new LetterheadError(k);
    return v || null;
  };
  const legalForm = clean(input.legalForm);
  if (!(LEGAL_FORMS as readonly string[]).includes(legalForm)) throw new LetterheadError("legalForm");
  const ownerName = text("ownerName", 2, 120), capital = text("capital", 1, 40);
  if (legalForm === "EI" && !ownerName) throw new LetterheadError("ownerName");
  if (legalForm !== "EI" && !capital) throw new LetterheadError("capital");
  const email = text("email", 5, 120), ibanText = clean(input.iban);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new LetterheadError("email");
  const iban = ibanText ? parseIban(ibanText) : null;
  if (ibanText && !iban) throw new LetterheadError("iban");
  return {
    legalForm: legalForm as LegalForm, ownerName: legalForm === "EI" ? ownerName : null, capital: legalForm === "EI" ? null : capital, rcs: text("rcs", 3, 80),
    phone: text("phone", 6, 30), email, website: text("website", 4, 120)?.replace(/^https?:\/\//i, "").replace(/\/+$/, "") ?? null, iban, footer: text("footer", 1, 300),
  };
}

type Row = { legal_form: LegalForm | null; owner_name: string | null; capital: string | null; rcs: string | null; phone: string | null; email: string | null; website: string | null; iban: string | null; footer: string | null; logo: string | null; logo_type: Logo["type"] | null };
const EMPTY: Letterhead = { legalForm: null, ownerName: null, capital: null, rcs: null, phone: null, email: null, website: null, iban: null, footer: null };

/** Réglages enregistrés ; à la première visite, téléphone, e-mail et nom proposés depuis le compte. */
export async function getLetterhead(driverId: string): Promise<{ values: Letterhead; logo: Logo | null; saved: boolean }> {
  const [rows, me] = await withUser(driverId, (sql) => [
    sql`SELECT legal_form, owner_name, capital, rcs, phone, email, website, iban, footer, encode(logo, 'base64') AS logo, logo_type FROM app.driver_letterheads WHERE driver_id = ${driverId}`,
    sql`SELECT display_name, phone, email FROM app.profiles WHERE id = ${driverId}`,
  ]);
  const r = (rows as Row[])[0], p = (me as { display_name: string | null; phone: string | null; email: string | null }[])[0];
  if (!r) return { values: { ...EMPTY, ownerName: p?.display_name ?? null, phone: p?.phone ?? null, email: p?.email ?? null }, logo: null, saved: false };
  return {
    values: { legalForm: r.legal_form, ownerName: r.owner_name, capital: r.capital, rcs: r.rcs, phone: r.phone, email: r.email, website: r.website, iban: r.iban, footer: r.footer },
    logo: decodeLogo(r.logo, r.logo_type), saved: r.legal_form !== null,
  };
}

export const decodeLogo = (base64: string | null, type: string | null): Logo | null =>
  base64 && (type === "image/png" || type === "image/jpeg") ? { bytes: new Uint8Array(Buffer.from(base64, "base64")), type } : null;

export async function saveLetterhead(driverId: string, input: Partial<Record<LetterheadField, string>>): Promise<void> {
  const l = parseLetterhead(input);
  await withUser(driverId, (sql) => [sql`
    INSERT INTO app.driver_letterheads (driver_id, legal_form, owner_name, capital, rcs, phone, email, website, iban, footer)
    VALUES (${driverId}, ${l.legalForm}, ${l.ownerName}, ${l.capital}, ${l.rcs}, ${l.phone}, ${l.email}, ${l.website}, ${l.iban}, ${l.footer})
    ON CONFLICT (driver_id) DO UPDATE SET legal_form = EXCLUDED.legal_form, owner_name = EXCLUDED.owner_name, capital = EXCLUDED.capital, rcs = EXCLUDED.rcs, phone = EXCLUDED.phone,
      email = EXCLUDED.email, website = EXCLUDED.website, iban = EXCLUDED.iban, footer = EXCLUDED.footer, updated_at = now()`]);
}

export const MAX_LOGO_BYTES = 200_000;
/** Type lu dans le fichier lui-même, jamais dans le nom ni l'en-tête envoyé par le navigateur. */
export function logoType(b: Uint8Array): Logo["type"] | null {
  if (b.length > 8 && [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((v, i) => b[i] === v)) return "image/png";
  return b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff ? "image/jpeg" : null;
}
export async function saveLogo(driverId: string, bytes: Uint8Array | null): Promise<void> {
  const type = bytes && bytes.length <= MAX_LOGO_BYTES ? logoType(bytes) : null;
  if (bytes && !type) throw new LetterheadError("logo");
  const data = bytes ? Buffer.from(bytes).toString("base64") : null;
  await withUser(driverId, (sql) => [sql`
    INSERT INTO app.driver_letterheads (driver_id, logo, logo_type) VALUES (${driverId}, decode(${data}, 'base64'), ${type})
    ON CONFLICT (driver_id) DO UPDATE SET logo = EXCLUDED.logo, logo_type = EXCLUDED.logo_type, updated_at = now()`]);
}

/** Lignes d'identité de la société, dans l'ordre où elles s'impriment. Rien n'est inventé : une valeur absente n'apparaît pas. */
export function sellerLines(s: Seller): { lines: string[]; legal: string } {
  const form = s.legalForm === "EI" ? (s.ownerName ? `${s.ownerName}, EI` : "Entrepreneur individuel (EI)") : s.legalForm ? `${s.legalForm}${s.capital ? ` au capital de ${s.capital}` : ""}` : null;
  const lines = [form, s.address, [s.phone, s.email].filter(Boolean).join(", ") || null, s.website].filter((x): x is string => !!x);
  const legal = [s.name, form, s.address, s.siret && `SIRET ${s.siret}`, s.rcs, s.vatRegime === "assujetti" && s.vatNumber && `TVA ${s.vatNumber}`, s.vtcRegistry && `Registre VTC ${s.vtcRegistry}`]
    .filter(Boolean).join(" - ");
  return { lines, legal };
}
