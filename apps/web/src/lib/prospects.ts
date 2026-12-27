/**
 * Fichier de prospects du chauffeur et relances à J+5 et J+14 (règles en base : migration 0027).
 */
import { normalizePhone, PROSPECT_KINDS, PROSPECT_STATUSES, type ProspectKind, type ProspectStatus } from "@relais/shared";
import { z } from "zod";
import { withUser } from "@/lib/db";

export type Prospect = {
  id: string;
  name: string;
  kind: ProspectKind;
  contactName: string | null;
  phone: string | null;
  email: string | null;
  notes: string | null;
  status: ProspectStatus;
  firstContactAt: Date | null;
  lastContactAt: Date | null;
  followupsDone: number;
  nextFollowupAt: Date | null;
  /** Relance à faire aujourd'hui ou en retard. */
  due: boolean;
  createdAt: Date;
};

export class ProspectError extends Error {
  constructor(public readonly field: string) {
    super(`Prospect refusé : ${field}`);
    this.name = "ProspectError";
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const opt = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : null));
const KINDS = PROSPECT_KINDS.map((k) => k.id) as [string, ...string[]];
const STATUSES = PROSPECT_STATUSES.map((s) => s.id) as [string, ...string[]];

const fields = z.object({
  name: z.string().trim().min(2).max(120),
  kind: z.enum(KINDS),
  contactName: opt(120),
  phone: opt(30),
  email: opt(200).refine((v) => v === null || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "email"),
  notes: opt(1000),
});

function parse<T extends z.ZodTypeAny>(schema: T, raw: unknown): z.output<T> {
  const r = schema.safeParse(raw);
  if (!r.success) {
    const f = r.error.issues[0]?.path[0];
    throw new ProspectError(typeof f === "string" ? f : "form");
  }
  return r.data;
}

function clean(raw: unknown) {
  const v = parse(fields, raw);
  let phone: string | null = null;
  if (v.phone) {
    phone = normalizePhone(v.phone);
    if (!phone) throw new ProspectError("phone");
  }
  return { ...v, phone, email: v.email ? v.email.toLowerCase() : null };
}

type Row = {
  id: string; name: string; kind: ProspectKind; contact_name: string | null; phone: string | null; email: string | null;
  notes: string | null; status: ProspectStatus; first_contact_at: string | Date | null; last_contact_at: string | Date | null;
  followups_done: number | string; next_followup_at: string | Date | null; created_at: string | Date;
};
const date = (v: string | Date | null) => (v === null ? null : new Date(v));

export async function listProspects(userId: string, now: Date = new Date()): Promise<Prospect[]> {
  const [rows] = await withUser(userId, (sql) => [sql`SELECT * FROM app.prospect_list() ORDER BY created_at DESC`]);
  return sortProspects(
    (rows as Row[]).map((r) => {
      const next = date(r.next_followup_at);
      return {
        id: r.id,
        name: r.name,
        kind: r.kind,
        contactName: r.contact_name,
        phone: r.phone,
        email: r.email,
        notes: r.notes,
        status: r.status,
        firstContactAt: date(r.first_contact_at),
        lastContactAt: date(r.last_contact_at),
        followupsDone: Number(r.followups_done),
        nextFollowupAt: next,
        due: next !== null && next.getTime() <= now.getTime(),
        createdAt: new Date(r.created_at),
      };
    }),
  );
}

/** Relances dues d'abord, puis à contacter, puis en cours (par date de relance), puis partenaires et refus. */
export function sortProspects(list: Prospect[]): Prospect[] {
  const rank = (p: Prospect) =>
    p.due ? 0 : p.status === "a_contacter" ? 1 : p.status === "partenaire" ? 3 : p.status === "refus" ? 4 : 2;
  return [...list].sort((a, b) => {
    const d = rank(a) - rank(b);
    if (d !== 0) return d;
    return (a.nextFollowupAt?.getTime() ?? Infinity) - (b.nextFollowupAt?.getTime() ?? Infinity);
  });
}

export async function addProspect(userId: string, raw: unknown): Promise<string> {
  const v = clean(raw);
  const [rows] = await withUser(userId, (sql) => [
    sql`INSERT INTO app.prospects (driver_id, name, kind, contact_name, phone, email, notes)
        VALUES (${userId}, ${v.name}, ${v.kind}, ${v.contactName}, ${v.phone}, ${v.email}, ${v.notes}) RETURNING id`,
  ]);
  return (rows as { id: string }[])[0]!.id;
}

export async function updateProspect(userId: string, id: string, raw: unknown): Promise<void> {
  if (!UUID.test(id)) throw new ProspectError("not_found");
  const status = parse(z.object({ status: z.enum(STATUSES) }), raw).status;
  const v = clean(raw);
  const [rows] = await withUser(userId, (sql) => [
    sql`UPDATE app.prospects SET name = ${v.name}, kind = ${v.kind}, contact_name = ${v.contactName}, phone = ${v.phone},
          email = ${v.email}, notes = ${v.notes}, status = ${status}
        WHERE id = ${id} RETURNING id`,
  ]);
  if ((rows as unknown[]).length === 0) throw new ProspectError("not_found");
}

/** « J'ai contacté / relancé » : la base fixe la prochaine relance (J+5, J+14, puis plus rien). */
export async function markContacted(userId: string, id: string): Promise<{ followupsDone: number; nextFollowupAt: Date | null }> {
  if (!UUID.test(id)) throw new ProspectError("not_found");
  try {
    const [rows] = await withUser(userId, (sql) => [sql`SELECT * FROM app.prospect_contacted(${id})`]);
    const r = (rows as { followups_done: number | string; next_followup_at: string | Date | null }[])[0]!;
    return { followupsDone: Number(r.followups_done), nextFollowupAt: date(r.next_followup_at) };
  } catch (e) {
    const code = (e as { code?: string }).code;
    if (code === "P0002") throw new ProspectError("not_found");
    if (code === "P0001") throw new ProspectError("closed");
    throw e;
  }
}

export async function deleteProspect(userId: string, id: string): Promise<void> {
  if (!UUID.test(id)) throw new ProspectError("not_found");
  await withUser(userId, (sql) => [sql`DELETE FROM app.prospects WHERE id = ${id} RETURNING id`]);
}

/** Nombre de relances à faire (tableau de bord). */
export async function countDueFollowups(userId: string): Promise<number> {
  const [rows] = await withUser(userId, (sql) => [sql`SELECT count(*) AS n FROM app.prospect_list() WHERE next_followup_at <= now()`]);
  return Number((rows as { n: string | number }[])[0]?.n ?? 0);
}
