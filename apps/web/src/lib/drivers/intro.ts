import "server-only";
import { sqlOwner, withUser } from "@/lib/db";

/** Présentation du chauffeur sur sa page publique (migration 0107) : rien n'est publié sans relecture. */
export const INTRO_MIN = 40, INTRO_MAX = 500;
export type Intro = { draft: string | null; reason: string | null; published: string | null };
export type AdminIntro = { driverId: string; company: string; slug: string; draft: string | null; published: string | null; waiting: boolean };
export class IntroError extends Error {
  constructor(public readonly reason: "length" | "contact" | "reason" | "changed") {
    super(`Présentation : ${reason}`);
    this.name = "IntroError";
  }
}
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Même mise au propre que la base. */
export const cleanIntro = (t: string) => t.replace(/\s+/g, " ").trim();
export const hasContact = (t: string) => /@|https?:|www\.|\.(fr|com|net|org|eu)\b/i.test(t) || /\d{8}/.test(t.replace(/[\s.()/-]/g, ""));

export async function getIntro(driverId: string): Promise<Intro> {
  const [rows] = await withUser(driverId, (sql) => [sql`SELECT draft, reason, published FROM app.driver_intros WHERE driver_id = ${driverId}`]);
  return (rows as Intro[])[0] ?? { draft: null, reason: null, published: null };
}

/** Texte vide : la présentation est retirée. */
export async function submitIntro(driverId: string, raw: string): Promise<"removed" | "sent" | "unchanged"> {
  const text = cleanIntro(raw);
  if (text && (text.length < INTRO_MIN || text.length > INTRO_MAX)) throw new IntroError("length");
  if (hasContact(text)) throw new IntroError("contact");
  const [, rows] = await withUser(driverId, (sql) => [sql`SELECT app.submit_driver_intro(${text})`, sql`SELECT draft, reason, published FROM app.driver_intros WHERE driver_id = ${driverId}`]);
  const now = (rows as Intro[])[0];
  return !now ? "removed" : now.draft ? "sent" : "unchanged";
}

export async function listIntros(adminId: string): Promise<AdminIntro[]> {
  const [rows] = await withUser(adminId, (sql) => [sql`SELECT driver_id, company, slug, draft, published, waiting FROM app.admin_driver_intros()`]);
  return (rows as { driver_id: string; company: string; slug: string; draft: string | null; published: string | null; waiting: boolean }[]).map(({ driver_id, ...r }) => ({ driverId: driver_id, ...r }));
}

/** `text` est le texte lu à l'écran : s'il a changé, la base refuse. Un motif renvoie le texte au chauffeur, ou le retire s'il était en ligne. */
export async function decideIntro(adminId: string, driverId: string, text: string, reason: string | null): Promise<void> {
  const why = reason === null ? null : reason.trim();
  if (why !== null && (why.length < 3 || why.length > 300)) throw new IntroError("reason");
  if (!UUID.test(driverId) || !text) throw new IntroError("changed");
  try {
    await withUser(adminId, (sql) => [sql`SELECT app.admin_decide_intro(${driverId}::uuid, ${text}, ${why})`]);
  } catch (e) {
    const code = (e as { code?: string }).code;
    if (code === "P0002") throw new IntroError("changed");
    if (code === "22023") throw new IntroError("reason");
    throw e;
  }
}

/** Un plus de la page publique : en panne, elle s'affiche sans présentation. */
export async function publicIntro(slug: string): Promise<string | null> {
  try {
    return ((await sqlOwner()`SELECT app.public_driver_intro(${slug}) AS t`) as { t: string | null }[])[0]?.t ?? null;
  } catch {
    return null;
  }
}
