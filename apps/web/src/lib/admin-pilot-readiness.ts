import "server-only";
import { withUser } from "@/lib/db";
import { getPublicDriver } from "@/lib/public-booking";

export const PILOT_TECHNICAL_LABELS = {
  public_profile: "Lecture de la page chauffeur",
  availability: "Vérification des indisponibilités",
  booking_request: "Enregistrement des demandes",
  replay: "Récupération du reçu (anti-doublon)",
  once: "Envoi unique (anti-doublon)",
  attempts: "Registre des tentatives",
  tracking: "Suivi passager",
} as const;
export type TechnicalKey = keyof typeof PILOT_TECHNICAL_LABELS;
export const PILOT_STATE_LABELS = {
  pending: "À valider", suspended: "Suspendue", missing_tariff: "Grille ou lien à vérifier", unavailable: "Lecture indisponible", ready: "Page accessible",
} as const;
export type PilotState = keyof typeof PILOT_STATE_LABELS;
type DriverRow = { id: string; company_name: string; slug: string; status: string };
export type PilotReadinessItem = { id: string; company: string; slug: string; state: PilotState; canTry: boolean };
export type AdminPilotReadiness = { checks: Record<TechnicalKey, boolean>; technicalReady: boolean; items: PilotReadinessItem[]; counts: Record<PilotState, number>; truncated: boolean };
const SIZE = 50;

/** Lecture uniquement des champs nécessaires, via la fonction SQL qui interdit l'accès non-admin. */
export async function getAdminPilotReadiness(adminId: string): Promise<AdminPilotReadiness> {
  const [drivers, technical] = await withUser(adminId, (sql) => [
    sql`SELECT id, company_name, slug, status FROM app.admin_list_drivers(NULL::app.driver_status) LIMIT 51`,
    sql`SELECT
      pg_catalog.to_regprocedure('app.public_driver(text)') IS NOT NULL AS public_profile,
      pg_catalog.to_regprocedure('app.public_driver_unavailable(text,timestamptz)') IS NOT NULL AS availability,
      pg_catalog.to_regprocedure('app.public_booking_request(jsonb)') IS NOT NULL AS booking_request,
      pg_catalog.to_regprocedure('app.public_booking_replay(uuid,text)') IS NOT NULL AS replay,
      pg_catalog.to_regprocedure('app.public_booking_request_once(uuid,text,jsonb)') IS NOT NULL AS once,
      pg_catalog.to_regclass('app.public_booking_attempts') IS NOT NULL AS attempts,
      pg_catalog.to_regprocedure('app.public_tracking(text)') IS NOT NULL AS tracking`,
  ]);
  const rawChecks = (technical as Record<string, unknown>[] | undefined)?.[0];
  const entries = Object.keys(PILOT_TECHNICAL_LABELS) as TechnicalKey[];
  if (!rawChecks || entries.some((key) => typeof rawChecks[key] !== "boolean")) throw new Error("Contrôles techniques indisponibles");
  const checks = Object.fromEntries(entries.map(key => [key, rawChecks[key]])) as Record<TechnicalKey, boolean>;
  const technicalReady = entries.every(key => checks[key]);
  const rows = drivers as DriverRow[];
  const selected = rows.slice(0, SIZE);
  const counts: Record<PilotState, number> = { pending: 0, suspended: 0, missing_tariff: 0, unavailable: 0, ready: 0 };
  const items: PilotReadinessItem[] = [];
  // Limite la concurrence à cinq lectures publiques, sans charger de données de client.
  for (let i = 0; i < selected.length; i += 5) {
    const group = await Promise.all(selected.slice(i, i + 5).map(async (row): Promise<PilotReadinessItem> => {
      let state: PilotState;
      if (row.status === "pending" || row.status === "suspended") state = row.status;
      else if (row.status !== "verified" || !checks.public_profile) state = "unavailable";
      else {
        try {
          const profile = await getPublicDriver(row.slug);
          state = !profile ? "missing_tariff" : profile.slug === row.slug ? "ready" : "unavailable";
        } catch { state = "unavailable"; }
      }
      return { id: row.id, company: row.company_name, slug: row.slug, state, canTry: state === "ready" && technicalReady };
    }));
    for (const item of group) { counts[item.state]++; items.push(item); }
  }
  return { checks, technicalReady, items, counts, truncated: rows.length > SIZE };
}
