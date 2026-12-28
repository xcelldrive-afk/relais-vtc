/**
 * Qui est connecté ? Utilisé par toutes les pages et routes réservées aux chauffeurs.
 */
import { normalizePhone } from "@relais/shared";
import { withUser } from "@/lib/db";
import { getAuth } from "@/lib/neon-auth";
import { hasFullApp } from "@/lib/pilot-config";
import { mayEnter } from "@/lib/driver-invites";
import { accountsOpen } from "@/lib/private-access";
import { confirmedAbsentSession, sdkAuthDiagnostic } from "@/lib/auth-diagnostics";

export type CurrentUser = { id: string; name: string; email: string; emailVerified: boolean; verifiedPhone?: string };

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

/** Une erreur de service ne constitue pas une preuve de déconnexion. */
export class SessionUnavailableError extends Error {
  constructor() {
    super("La vérification de la session est momentanément indisponible.");
    this.name = "SessionUnavailableError";
  }
}

function sessionFailure(meta: unknown, stage: "response" | "exception" | "invalid"): never {
  const diagnostic = sdkAuthDiagnostic(meta);
  console.warn("[auth-session]", {
    ...diagnostic,
    code: diagnostic.code === "UNKNOWN_AUTH_ERROR" ? "AUTH_UNAVAILABLE" : diagnostic.code,
    stage,
  });
  // Ne pas rattacher la cause brute : elle peut contenir des données d'authentification.
  throw new SessionUnavailableError();
}

export async function getCurrentUser(): Promise<CurrentUser | null> {
  const pilot = hasFullApp(process.env);
  let result: Awaited<ReturnType<ReturnType<typeof getAuth>["getSession"]>>;
  try {
    result = await getAuth().getSession();
  } catch (error) {
    if (pilot) sessionFailure(error, "exception");
    throw error;
  }
  const { data, error } = result;
  const u = data?.user;
  if (pilot && error) {
    if (!u && !data?.session && confirmedAbsentSession(error)) return null;
    sessionFailure(error, "response");
  }
  if (!u) {
    if (pilot && data?.session) sessionFailure(null, "invalid");
    return null;
  }
  if (pilot && (typeof u.id !== "string" || !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(u.id))) {
    sessionFailure(null, "invalid");
  }
  // Phase privée : un compte créé sans invitation, même directement chez le fournisseur, n'ouvre rien.
  if (!(await mayEnter(typeof u.email === "string" ? u.email : null).catch((e: unknown) => sessionFailure(e, "exception")))) return null;
  // Comptes ouverts à tous : sans adresse confirmée, on n'est personne. Sinon il suffirait d'écrire l'adresse d'un autre.
  if (accountsOpen(process.env) && u.emailVerified !== true) return null;
  const extra = u as {phoneNumber?: unknown; phoneNumberVerified?: unknown};
  const verifiedPhone = extra.phoneNumberVerified === true && typeof extra.phoneNumber === "string" ? normalizePhone(extra.phoneNumber) : null;
  return {
    id: u.id,
    name: pilot && typeof u.name !== "string" ? "" : u.name,
    email: pilot && typeof u.email !== "string" ? "" : u.email,
    emailVerified: pilot ? u.emailVerified === true && typeof u.email === "string" && u.email.length > 0 : Boolean(u.emailVerified),
    ...(verifiedPhone ? { verifiedPhone } : {}),
  };
}

/** Identifiant du chauffeur connecté, qui a déjà sa fiche. */
export async function requireDriverId(): Promise<string> {
  const user = await getCurrentUser();
  if (!user) throw new NotSignedInError();
  const [rows] = await withUser(user.id, (sql) => [sql`SELECT 1 AS ok FROM app.drivers WHERE id = ${user.id}`]);
  if (!rows || (rows as unknown[]).length === 0) throw new NoDriverProfileError();
  return user.id;
}
