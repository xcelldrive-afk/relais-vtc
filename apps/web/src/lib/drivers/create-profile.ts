/**
 * Création de la fiche chauffeur par le chauffeur lui-même, après son inscription.
 * La RLS impose status = 'pending' et plan = 'essentiel' : on ne les fixe jamais ici.
 */
import { normalizePhone, slugify } from "@relais/shared";
import { z } from "zod";
import { withUser } from "@/lib/db";

export const driverProfileInput = z.object({
  companyName: z.string().trim().min(2).max(80),
  city: z.string().trim().min(2).max(60),
  phone: z.string().trim().optional(),
});

export type DriverProfileInput = z.infer<typeof driverProfileInput>;
type Field = "companyName" | "city" | "phone";

export class ProfileInputError extends Error {
  constructor(public readonly field: Field) {
    super(`Champ invalide : ${field}`);
    this.name = "ProfileInputError";
  }
}

const isSlugTaken = (e: unknown) => {
  const err = e as { code?: string; constraint?: string };
  return err?.code === "23505" && String(err.constraint ?? "").includes("slug");
};

export async function createDriverProfile(
  user: { id: string; name: string; email: string },
  input: unknown,
): Promise<{ slug: string }> {
  const parsed = driverProfileInput.safeParse(input);
  if (!parsed.success) throw new ProfileInputError((parsed.error.issues[0]?.path[0] as Field) ?? "companyName");
  const { companyName, city } = parsed.data;
  let phone: string | null = null;
  if (parsed.data.phone) {
    phone = normalizePhone(parsed.data.phone);
    if (!phone) throw new ProfileInputError("phone");
  }
  const name = user.name.trim().slice(0, 80);
  const displayName = name.length >= 2 ? name : companyName;

  const candidates = [slugify(companyName), ...Array.from({ length: 8 }, (_, i) => slugify(companyName, i + 2))];
  candidates.push(`${slugify(companyName)}-${user.id.replace(/-/g, "").slice(0, 6)}`);

  for (const slug of candidates) {
    let results: unknown[];
    try {
      results = await withUser(user.id, (sql) => [
        sql`INSERT INTO app.profiles (id, role, display_name, email, phone)
            VALUES (${user.id}, 'driver', ${displayName}, ${user.email}, ${phone})
            ON CONFLICT (id) DO NOTHING`,
        sql`INSERT INTO app.drivers (id, slug, company_name, city)
            VALUES (${user.id}, ${slug}, ${companyName}, ${city})
            ON CONFLICT (id) DO NOTHING
            RETURNING slug`,
      ]);
    } catch (e) {
      if (isSlugTaken(e)) continue;
      throw e;
    }
    const created = results[1] as { slug: string }[] | undefined;
    if (created && created.length > 0) return { slug: created[0]!.slug };
    // Fiche déjà créée (double envoi) : on renvoie celle qui existe.
    const [existing] = await withUser(user.id, (sql) => [sql`SELECT slug FROM app.drivers WHERE id = ${user.id}`]);
    const row = (existing as { slug: string }[] | undefined)?.[0];
    if (row) return { slug: row.slug };
    throw new Error("Fiche chauffeur introuvable après création");
  }
  throw new Error("Aucun lien public disponible");
}
