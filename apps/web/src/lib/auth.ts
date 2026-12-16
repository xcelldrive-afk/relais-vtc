/**
 * Qui est connecté ? Utilisé par toutes les pages et routes réservées aux chauffeurs.
 */
import { withUser } from "@/lib/db";
import { getAuth } from "@/lib/neon-auth";

export type CurrentUser = { id: string; name: string; email: string; emailVerified: boolean };

export class NotSignedInError extends Error {
  constructor() {
    super("Pas connecté");
    this.name = "NotSignedInError";
  }
}

export class NoDriverProfileError extends Error {
  constructor() {
    super("Fiche chauffeur à compléter");
    this.name = "NoDriverProfileError";
  }
}

export async function getCurrentUser(): Promise<CurrentUser | null> {
  const { data } = await getAuth().getSession();
  const u = data?.user;
  if (!u) return null;
  return { id: u.id, name: u.name, email: u.email, emailVerified: Boolean(u.emailVerified) };
}

/** Identifiant du chauffeur connecté, qui a déjà sa fiche. */
export async function requireDriverId(): Promise<string> {
  const user = await getCurrentUser();
  if (!user) throw new NotSignedInError();
  const [rows] = await withUser(user.id, (sql) => [sql`SELECT 1 AS ok FROM app.drivers WHERE id = ${user.id}`]);
  if (!rows || (rows as unknown[]).length === 0) throw new NoDriverProfileError();
  return user.id;
}
