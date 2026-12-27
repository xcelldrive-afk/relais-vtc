/**
 * Fiche du chauffeur modifiable par lui-même : société, ville, téléphone, commission par défaut quand il partage,
 * lien de sa fiche Google. Le lien public (slug) ne change pas ici : il casserait les liens déjà partagés.
 */
import { normalizePhone } from "@relais/shared";
import { withUser } from "@/lib/db";

export type ProfileField = "companyName" | "city" | "phone" | "commission" | "gbpUrl";

export class ProfileEditError extends Error {
  constructor(public readonly field: ProfileField) {
    super(`Profil : ${field}`);
    this.name = "ProfileEditError";
  }
}

export type ProfileEdit = { companyName: string; city: string; phone: string | null; commissionBp: number; gbpUrl: string | null; listed: boolean };
export type Profile = { companyName: string; city: string | null; slug: string; commission: string; gbpUrl: string | null; phone: string | null; listed: boolean };

const clean = (v: string | undefined) => (v ?? "").trim().replace(/\s+/g, " ");

const GOOGLE_HOSTS = new Set(["g.page", "maps.app.goo.gl", "goo.gl", "google.com", "google.fr"]);
const isGoogleHost = (h: string) => GOOGLE_HOSTS.has(h) || h.endsWith(".google.com") || h.endsWith(".google.fr");

function parseGbpUrl(v: string): string | null {
  if (v === "") return null;
  let u: URL;
  try {
    u = new URL(v);
  } catch {
    throw new ProfileEditError("gbpUrl");
  }
  if (u.protocol !== "https:" || !isGoogleHost(u.hostname.toLowerCase()) || v.length > 500) throw new ProfileEditError("gbpUrl");
  return v;
}

export function parseProfile(input: Partial<Record<"companyName" | "city" | "phone" | "commission" | "gbpUrl" | "listed", string>>): ProfileEdit {
  const companyName = clean(input.companyName);
  if (companyName.length < 2 || companyName.length > 80) throw new ProfileEditError("companyName");
  const city = clean(input.city);
  if (city.length < 2 || city.length > 60) throw new ProfileEditError("city");
  const rawPhone = clean(input.phone);
  const phone = rawPhone === "" ? null : normalizePhone(rawPhone);
  if (rawPhone !== "" && !phone) throw new ProfileEditError("phone");
  const c = clean(input.commission).replace(/\s?%$/, "");
  if (!/^\d{1,2}([.,]\d{1,2})?$/.test(c)) throw new ProfileEditError("commission");
  const commissionBp = Math.round(Number(c.replace(",", ".")) * 100);
  if (commissionBp < 500 || commissionBp > 2000) throw new ProfileEditError("commission");
  const listed = input.listed === "on" || input.listed === "true";
  return { companyName, city, phone, commissionBp, gbpUrl: parseGbpUrl(clean(input.gbpUrl)), listed };
}

export async function getProfile(driverId: string): Promise<Profile | null> {
  const [rows] = await withUser(driverId, (sql) => [
    sql`SELECT d.company_name, d.city, d.slug, d.default_share_commission_bp, d.gbp_url, d.listed, p.phone
        FROM app.drivers d JOIN app.profiles p ON p.id = d.id WHERE d.id = ${driverId}`,
  ]);
  const r = (rows as { company_name: string; city: string | null; slug: string; default_share_commission_bp: number; gbp_url: string | null; phone: string | null; listed: boolean }[])[0];
  if (!r) return null;
  return {
    companyName: r.company_name, city: r.city, slug: r.slug, gbpUrl: r.gbp_url, phone: r.phone, listed: r.listed !== false,
    commission: String(Number(r.default_share_commission_bp) / 100).replace(".", ","),
  };
}

export async function saveProfile(driverId: string, input: Parameters<typeof parseProfile>[0]): Promise<void> {
  const p = parseProfile(input);
  await withUser(driverId, (sql) => [
    sql`UPDATE app.drivers SET company_name = ${p.companyName}, city = ${p.city}, default_share_commission_bp = ${p.commissionBp}, gbp_url = ${p.gbpUrl},
            listed = ${p.listed}
        WHERE id = ${driverId}`,
    sql`UPDATE app.profiles SET phone = ${p.phone} WHERE id = ${driverId}`,
  ]);
}
