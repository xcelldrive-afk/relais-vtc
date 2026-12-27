/**
 * Problème sur une course (migration 0100) : le client écrit depuis son lien de suivi, le chauffeur répond,
 * XCELL n'intervient que si le client le demande. Les droits et les délais sont contrôlés par la base.
 */
import "server-only";
import { sqlOwner, withUser } from "@/lib/db";
import type { IssueKind } from "./issue-kinds";

export type IssueStatus = "open" | "answered" | "resolved";
export type IssueMessage = { author: "client" | "driver" | "xcell"; company: string | null; body: string; at: Date };
export type ClientIssue = { canWrite: boolean; canEscalate: boolean; kind: IssueKind | null; status: IssueStatus | null; escalated: boolean; messages: IssueMessage[] };
export type DriverIssue = { kind: IssueKind; status: IssueStatus; escalated: boolean; messages: IssueMessage[] };
export type OpenIssue = { id: string; reference: string; kind: IssueKind; waitingSince: Date; pickupAt: Date; escalated: boolean };
export type AdminIssue = DriverIssue & { id: string; reference: string; waitingSince: Date; pickupAt: Date; rideStatus: string; ownerCompany: string; ownerPhone: string | null; driverCompany: string | null; clientName: string | null };

export type IssueReason = "invalid" | "closed" | "limit" | "not_found";
export class IssueError extends Error {
  constructor(public readonly reason: IssueReason) {
    super(`Problème : ${reason}`);
    this.name = "IssueError";
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TOKEN = /^[A-Za-z0-9_-]{24}$/;
const REASONS: Record<string, IssueReason> = { "22023": "invalid", P0001: "closed", P0100: "limit", P0002: "not_found" };

async function guarded(ok: boolean, run: () => Promise<unknown>): Promise<void> {
  if (!ok) throw new IssueError("not_found");
  try {
    await run();
  } catch (e) {
    const reason = REASONS[(e as { code?: string }).code ?? ""];
    if (reason) throw new IssueError(reason);
    throw e;
  }
}

type RawMessage = { author: IssueMessage["author"]; company: string | null; body: string; at: string };
const messages = (raw: unknown): IssueMessage[] => ((raw ?? []) as RawMessage[]).map((m) => ({ author: m.author, company: m.company, body: m.body, at: new Date(m.at) }));

/** null tant que la migration 0100 n'est pas appliquée, ou si le lien est inconnu. */
export async function getClientIssue(token: string): Promise<ClientIssue | null> {
  if (!TOKEN.test(token)) return null;
  try {
    const [r] = (await sqlOwner()`SELECT * FROM app.public_ride_issue(${token})`) as { can_write: boolean; can_escalate: boolean; kind: IssueKind | null; status: IssueStatus | null; escalated: boolean; messages: unknown }[];
    return r ? { canWrite: r.can_write, canEscalate: r.can_escalate, kind: r.kind, status: r.status, escalated: r.escalated, messages: messages(r.messages) } : null;
  } catch (e) {
    if ((e as { code?: string }).code === "42883") return null;
    throw e;
  }
}

export const writeIssue = (token: string, kind: string, body: string) =>
  guarded(TOKEN.test(token), () => sqlOwner()`SELECT app.public_write_issue(${token}, ${kind || null}, ${body})`);
export const stepIssue = (token: string, step: "resolved" | "escalate") =>
  guarded(TOKEN.test(token), () => sqlOwner()`SELECT app.public_issue_step(${token}, ${step})`);

export async function getDriverIssue(driverId: string, bookingId: string): Promise<DriverIssue | null> {
  if (!UUID.test(bookingId)) return null;
  const [rows] = await withUser(driverId, (sql) => [sql`SELECT * FROM app.my_ride_issue(${bookingId}::uuid)`]);
  const r = (rows as { kind: IssueKind; status: IssueStatus; escalated: boolean; messages: unknown }[])[0];
  return r ? { kind: r.kind, status: r.status, escalated: r.escalated, messages: messages(r.messages) } : null;
}

export async function listOpenIssues(driverId: string): Promise<OpenIssue[]> {
  const [rows] = await withUser(driverId, (sql) => [sql`SELECT * FROM app.my_open_issues()`]);
  return (rows as { booking_id: string; reference: string; kind: IssueKind; waiting_since: string; pickup_at: string; escalated: boolean }[])
    .map((r) => ({ id: r.booking_id, reference: r.reference, kind: r.kind, waitingSince: new Date(r.waiting_since), pickupAt: new Date(r.pickup_at), escalated: r.escalated }));
}

export const answerIssue = (driverId: string, bookingId: string, body: string) =>
  guarded(UUID.test(bookingId), () => withUser(driverId, (sql) => [sql`SELECT app.answer_ride_issue(${bookingId}::uuid, ${body})`]));

export async function listAdminIssues(adminId: string): Promise<AdminIssue[]> {
  const [rows] = await withUser(adminId, (sql) => [sql`SELECT * FROM app.admin_ride_issues()`]);
  type R = { booking_id: string; reference: string; kind: IssueKind; status: IssueStatus; waiting_since: string; pickup_at: string; ride_status: string; owner_company: string; owner_phone: string | null; driver_company: string | null; client_name: string | null; messages: unknown };
  return (rows as R[]).map((r) => ({
    id: r.booking_id, reference: r.reference, kind: r.kind, status: r.status, escalated: true, waitingSince: new Date(r.waiting_since), pickupAt: new Date(r.pickup_at), rideStatus: r.ride_status,
    ownerCompany: r.owner_company, ownerPhone: r.owner_phone, driverCompany: r.driver_company, clientName: r.client_name, messages: messages(r.messages),
  }));
}

export const answerAsAdmin = (adminId: string, bookingId: string, body: string, resolve: boolean) =>
  guarded(UUID.test(bookingId), () => withUser(adminId, (sql) => [sql`SELECT app.admin_answer_issue(${bookingId}::uuid, ${body}, ${resolve})`]));

/** Nombre de dossiers en attente d'XCELL ; null si la lecture échoue : l'accueil reste utilisable. */
export async function countAdminIssues(adminId: string): Promise<number | null> {
  try {
    const [rows] = await withUser(adminId, (sql) => [sql`SELECT app.admin_issues_pending() AS n`]);
    return Number((rows as { n: number }[])[0]?.n ?? 0);
  } catch (e) {
    console.error("[problemes] compteur", (e as { code?: string }).code ?? (e as Error).name);
    return null;
  }
}
