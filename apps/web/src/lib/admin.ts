/**
 * Administration XCELL : vérification des chauffeurs.
 * Les droits sont contrôlés par la base (app.is_admin(), fonctions SECURITY DEFINER) : ce module ne fait que les appeler.
 */
import { NotSignedInError, getCurrentUser } from "@/lib/auth";
import { withUser } from "@/lib/db";

export class NotAdminError extends Error {
  constructor() {
    super("Réservé à XCELL");
    this.name = "NotAdminError";
  }
}

export const DRIVER_STATUSES = ["pending", "verified", "suspended"] as const;
export type DriverStatus = (typeof DRIVER_STATUSES)[number];

export const isDriverStatus = (v: unknown): v is DriverStatus => typeof v === "string" && (DRIVER_STATUSES as readonly string[]).includes(v);

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type AdminDriver = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  company: string;
  siret: string | null;
  city: string | null;
  status: DriverStatus;
  createdAt: Date;
};

/** Le compte est-il administrateur XCELL ? (vérifié par la base, avec sa session) */
export async function isAdmin(userId: string): Promise<boolean> {
  const [rows] = await withUser(userId, (sql) => [sql`SELECT app.is_admin() AS admin`]);
  return (rows as { admin: boolean }[])[0]?.admin === true;
}

/** Identifiant de l'administrateur connecté. */
export async function requireAdminId(): Promise<string> {
  const user = await getCurrentUser();
  if (!user) throw new NotSignedInError();
  if (!(await isAdmin(user.id))) throw new NotAdminError();
  return user.id;
}

type Row = {
  id: string; display_name: string; email: string; phone: string | null; company_name: string;
  siret: string | null; city: string | null; status: DriverStatus; created_at: string | Date;
};

export async function listDriversForAdmin(adminId: string, status?: string): Promise<AdminDriver[]> {
  const filter = isDriverStatus(status) ? status : null;
  const [rows] = await withUser(adminId, (sql) => [sql`SELECT * FROM app.admin_list_drivers(${filter}::app.driver_status)`]);
  return (rows as Row[]).map((r) => ({
    id: r.id, name: r.display_name, email: r.email, phone: r.phone, company: r.company_name,
    siret: r.siret, city: r.city, status: r.status, createdAt: new Date(r.created_at),
  }));
}

export async function setDriverStatus(adminId: string, driverId: string, status: string, note?: string): Promise<void> {
  if (!isDriverStatus(status)) throw new Error("Statut inconnu");
  if (!UUID.test(driverId)) throw new Error("Chauffeur inconnu");
  const cleanNote = note?.trim() ? note.trim().slice(0, 500) : null;
  await withUser(adminId, (sql) => [sql`SELECT app.admin_set_driver_status(${driverId}::uuid, ${status}::app.driver_status, ${cleanNote})`]);
}
