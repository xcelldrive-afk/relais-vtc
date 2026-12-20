/** Retours des testeurs (bogues, idées, questions) ; règles en base : migration 0030. */
import { withUser } from "@/lib/db";

export class FeedbackError extends Error {
  constructor(public readonly field: "message" | "answer" | "not_found") {
    super(`Retour refusé : ${field}`);
    this.name = "FeedbackError";
  }
}

export type FeedbackKind = "bug" | "idee" | "question";
export type Feedback = {
  id: string; kind: FeedbackKind; page: string | null; message: string; status: "nouveau" | "traite"; answer: string | null;
  createdAt: Date; handledAt: Date | null; author?: string;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const KINDS: FeedbackKind[] = ["bug", "idee", "question"];

export async function sendFeedback(userId: string, input: { kind?: string; page?: string; message: string }): Promise<void> {
  const message = input.message.trim();
  if (message.length < 5 || message.length > 2000) throw new FeedbackError("message");
  const kind = KINDS.includes(input.kind as FeedbackKind) ? (input.kind as FeedbackKind) : "bug";
  const page = input.page && input.page.startsWith("/") && !input.page.startsWith("//") && input.page.length <= 200 ? input.page : null;
  await withUser(userId, (sql) => [
    sql`INSERT INTO app.feedback (author_id, kind, page, message) VALUES (${userId}, ${kind}, ${page}, ${message}) RETURNING id`,
  ]);
}

type Row = { id: string; kind: FeedbackKind; page: string | null; message: string; status: "nouveau" | "traite"; answer: string | null; created_at: string | Date; handled_at: string | Date | null; author?: string };
const toFeedback = (r: Row): Feedback => ({
  id: r.id, kind: r.kind, page: r.page, message: r.message, status: r.status, answer: r.answer,
  createdAt: new Date(r.created_at), handledAt: r.handled_at ? new Date(r.handled_at) : null,
  ...(r.author !== undefined ? { author: r.author } : {}),
});

export async function listMyFeedback(userId: string): Promise<Feedback[]> {
  const [rows] = await withUser(userId, (sql) => [sql`SELECT * FROM app.feedback WHERE author_id = ${userId} ORDER BY created_at DESC LIMIT 50`]);
  return (rows as Row[]).map(toFeedback);
}

/** Pour XCELL : tous les retours (la base refuse aux autres), nouveaux d'abord. */
export async function listAllFeedback(adminId: string): Promise<Feedback[]> {
  const [rows] = await withUser(adminId, (sql) => [sql`SELECT * FROM app.admin_list_feedback()`]);
  return (rows as Row[]).map(toFeedback);
}

export async function handleFeedback(adminId: string, id: string, answer: string): Promise<void> {
  if (!UUID.test(id)) throw new FeedbackError("not_found");
  const clean = answer.trim();
  if (clean.length > 500) throw new FeedbackError("answer");
  await withUser(adminId, (sql) => [sql`SELECT app.admin_handle_feedback(${id}, ${clean || null})`]);
}
