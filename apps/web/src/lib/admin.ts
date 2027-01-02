import {documentDownload} from "@/lib/drivers/documents";
/**
 * Administration XCELL : vérification des chauffeurs.
 * Les droits sont contrôlés par la base (app.is_admin(), fonctions SECURITY DEFINER) : ce module ne fait que les appeler.
 */
import { NotSignedInError, getCurrentUser } from "@/lib/auth";
import { withUser } from "@/lib/db";
import { lastMonths } from "@/lib/stats";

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
  slug: string;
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
  siret: string | null; city: string | null; status: DriverStatus; created_at: string | Date; slug: string;
};

export async function listDriversForAdmin(adminId: string, status?: string): Promise<AdminDriver[]> {
  const filter = isDriverStatus(status) ? status : null;
  const [rows] = await withUser(adminId, (sql) => [sql`SELECT * FROM app.admin_list_drivers(${filter}::app.driver_status)`]);
  return (rows as Row[]).map((r) => ({
    id: r.id, name: r.display_name, email: r.email, phone: r.phone, company: r.company_name,
    siret: r.siret, city: r.city, status: r.status, createdAt: new Date(r.created_at), slug: r.slug,
  }));
}

export async function setDriverStatus(adminId: string, driverId: string, status: string, note?: string): Promise<void> {
  if (!isDriverStatus(status)) throw new Error("Statut inconnu");
  if (!UUID.test(driverId)) throw new Error("Chauffeur inconnu");
  const cleanNote = note?.trim() ? note.trim().slice(0, 500) : null;
  await withUser(adminId, (sql) => [sql`SELECT app.admin_set_driver_status(${driverId}::uuid, ${status}::app.driver_status, ${cleanNote})`]);
}

export type AdminOverview = {
  driversPending: number; driversVerified: number; driversSuspended: number; newDrivers: number;
  rides: number; ridesCompleted: number; revenueCents: number; sharedCompleted: number; platformCents: number;
  publicRequests: number; openOffers: number; partnersActive: number; partnerRides: number;
};

/** Activité du réseau pour un mois (« AAAA-MM », fuseau de Paris) ; réservé aux administrateurs (contrôlé par la base). */
export async function getAdminOverview(adminId: string, month: string): Promise<AdminOverview> {
  const start = `${/^\d{4}-(0[1-9]|1[0-2])$/.test(month) ? month : "2000-01"}-01`;
  const [rows] = await withUser(adminId, (sql) => [sql`SELECT * FROM app.admin_overview(${start}::date)`]);
  const r = (rows as Record<string, string | number>[])[0] ?? {};
  const n = (k: string) => Number(r[k] ?? 0);
  return {
    driversPending: n("drivers_pending"), driversVerified: n("drivers_verified"), driversSuspended: n("drivers_suspended"), newDrivers: n("new_drivers"),
    rides: n("rides"), ridesCompleted: n("rides_completed"), revenueCents: n("revenue_cents"), sharedCompleted: n("shared_completed"),
    platformCents: n("platform_cents"), publicRequests: n("public_requests"), openOffers: n("open_offers"),
    partnersActive: n("partners_active"), partnerRides: n("partner_rides"),
  };
}

/** Ce que les entreprises attendent d'XCELL : trajets (à chiffrer, ou devis accepté sans course) et comptes à vérifier. null si la lecture échoue : l'accueil reste utilisable, l'erreur part au journal. */
export async function getBusinessPending(adminId: string): Promise<{ rides: number; accounts: number } | null> {
  try {
    const [rows] = await withUser(adminId, (sql) => [sql`SELECT app.admin_business_pending() AS rides, app.admin_business_access_pending() AS accounts`]);
    const r = (rows as { rides: number | string; accounts: number | string }[])[0];
    return { rides: Number(r?.rides ?? 0), accounts: Number(r?.accounts ?? 0) };
  } catch (e) {
    console.error("[entreprises] compteurs", (e as { code?: string }).code ?? (e as Error).name);
    return null;
  }
}

export type AdminMonth = { month: string; ridesCompleted: number; revenueCents: number; platformCents: number; newDrivers: number; publicRequests: number };

/** Les 12 derniers mois du réseau (mêmes règles que la vue d'ensemble), en une transaction. */
export async function getAdminTrend(adminId: string, now: Date = new Date()): Promise<AdminMonth[]> {
  const months = lastMonths(now);
  const results = await withUser(adminId, (sql) => months.map((m) => sql`SELECT * FROM app.admin_overview(${`${m}-01`}::date)`));
  return months.map((month, i) => {
    const r = ((results[i] as Record<string, string | number>[])[0]) ?? {};
    const n = (k: string) => Number(r[k] ?? 0);
    return { month, ridesCompleted: n("rides_completed"), revenueCents: n("revenue_cents"), platformCents: n("platform_cents"), newDrivers: n("new_drivers"), publicRequests: n("public_requests") };
  });
}

export class ReviewError extends Error {
  constructor(public readonly reason: "note" | "not_found" | "stale" | "unavailable" | "confirm") {
    super(`Relecture : ${reason}`);
    this.name = "ReviewError";
  }
}

/** Valide ou refuse une pièce justificative ; un refus exige un motif (300 caractères au plus). */
export async function reviewDocument(adminId: string, docId: string, approve: boolean, note: string): Promise<void> {
  const n = note.trim();
  if ((!approve && n === "") || n.length > 300) throw new ReviewError("note");
  if (!UUID.test(docId)) throw new ReviewError("not_found");
  try {
    await withUser(adminId, (sql) => [sql`SELECT app.admin_review_document(${docId}::uuid, ${approve}, ${n === "" ? null : n})`]);
  } catch (e) {
    const code = (e as { code?: string }).code;
    if (code === "P0002") throw new ReviewError("not_found");
    if (code === "22023") throw new ReviewError("note");
    throw e;
  }
}

export type AdminReview = { id: string; rating: number; comment: string | null; name: string | null; createdAt: Date; reference: string; driver: string; hidden: string | null };

export async function listRecentReviews(adminId: string): Promise<AdminReview[]> {
  const [rows] = await withUser(adminId, (sql) => [
    sql`SELECT r.id, r.rating, r.comment, r.display_name, r.created_at, b.reference, d.company_name, r.hidden_at, r.hidden_reason
        FROM app.reviews r JOIN app.bookings b ON b.id = r.booking_id JOIN app.drivers d ON d.id = r.driver_id
        ORDER BY r.created_at DESC LIMIT 100`,
  ]);
  type R = { id: string; rating: number; comment: string | null; display_name: string | null; created_at: string | Date; reference: string; company_name: string; hidden_at: string | null; hidden_reason: string | null };
  return (rows as R[]).map((r) => ({
    id: r.id, rating: Number(r.rating), comment: r.comment, name: r.display_name, createdAt: new Date(r.created_at), reference: r.reference,
    driver: r.company_name, hidden: r.hidden_at ? (r.hidden_reason ?? "Masqué") : null,
  }));
}

/** Masque un avis illicite (injure, données personnelles…) ; motif obligatoire, journalisé. */
export async function hideReview(adminId: string, reviewId: string, reason: string): Promise<void> {
  const r = reason.trim();
  if (r === "" || r.length > 200) throw new ReviewError("note");
  if (!UUID.test(reviewId)) throw new ReviewError("not_found");
  try {
    await withUser(adminId, (sql) => [sql`SELECT app.admin_hide_review(${reviewId}::uuid, ${r})`]);
  } catch (e) {
    if ((e as { code?: string }).code === "P0002") throw new ReviewError("not_found");
    throw e;
  }
}

export class SlugChangeError extends Error {
  constructor(public readonly reason: "invalid" | "reserved" | "taken" | "not_found") {
    super(`Lien public : ${reason}`);
    this.name = "SlugChangeError";
  }
}

/** Nouveau lien public d'un chauffeur ; l'ancien redirige vers le nouveau (règles et journal dans la base). */
export async function setDriverSlug(adminId: string, driverId: string, slug: string): Promise<string> {
  if (!UUID.test(driverId)) throw new SlugChangeError("not_found");
  const s = slug.trim();
  if (s === "" || s.length > 60) throw new SlugChangeError("invalid");
  try {
    const [rows] = await withUser(adminId, (sql) => [sql`SELECT app.admin_set_driver_slug(${driverId}::uuid, ${s}) AS slug`]);
    return (rows as { slug: string }[])[0]!.slug;
  } catch (e) {
    const code = (e as { code?: string }).code;
    if (code === "22023") throw new SlugChangeError("invalid");
    if (code === "23514") throw new SlugChangeError("reserved");
    if (code === "23505") throw new SlugChangeError("taken");
    if (code === "P0002") throw new SlugChangeError("not_found");
    throw e;
  }
}

/** Décision liée au dossier précis du chauffeur. */
export async function reviewDriverDocument(adminId:string,driverId:string,docId:string,approve:boolean,note:string):Promise<void>{
 const n=note.trim();
 if((!approve&&!n)||n.length>300)throw new ReviewError("note");
 if(typeof approve!=="boolean"||!UUID.test(adminId)||!UUID.test(driverId)||!UUID.test(docId))throw new ReviewError("not_found");
 try{
  const [rows]=await withUser(adminId,sql=>[sql`SELECT driver_id,storage_key,status FROM app.driver_documents WHERE id=${docId}::uuid AND driver_id=${driverId}::uuid`]);
  const d=(rows as {driver_id?:unknown;storage_key?:unknown;status?:unknown}[])[0];
  if(!d||d.driver_id!==driverId||typeof d.storage_key!=="string")throw new ReviewError("not_found");
  if(d.status!=="submitted")throw new ReviewError("stale");
  // Une approbation sans objet lisible n'est pas une vérification ; le refus motivé reste possible.
  if(approve&&!await documentDownload(adminId,docId))throw new ReviewError("unavailable");
  await withUser(adminId,sql=>[sql`SELECT app.admin_review_driver_document(${driverId}::uuid,${docId}::uuid,${d.storage_key},${approve},${n||null})`]);
 }catch(error){
  if(error instanceof ReviewError)throw error;
  const code=(error as {code?:string})?.code;
  if(code==="P0002")throw new ReviewError("not_found");
  if(code==="40001")throw new ReviewError("stale");
  if(code==="22023")throw new ReviewError("note");
  throw new ReviewError("unavailable");
 }
}
