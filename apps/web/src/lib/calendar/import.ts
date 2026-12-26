/**
 * Agenda personnel du chauffeur (migration 0101). L'adresse iCal privée ouvre tout son agenda : elle est chiffrée avant la base,
 * n'est jamais réaffichée ni journalisée, et seuls les serveurs de Google, Apple et Outlook sont interrogés.
 */
import "server-only";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { after } from "next/server";
import { sqlOwner, withUser } from "@/lib/db";
import { derivedKey } from "@/lib/derived-secret";
import { busyTimes, type Busy } from "./busy";
import { calendarSource, type CalendarSource } from "./source";

export class CalendarImportError extends Error {
  constructor(public readonly reason: "address" | "unreadable" | "unavailable") {
    super(`Agenda personnel : ${reason}`);
    this.name = "CalendarImportError";
  }
}

const key = () => derivedKey("calendar-import-v1");
export function seal(url: string): string | null {
  const k = key();
  if (!k) return null;
  const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", k, iv);
  const body = Buffer.concat([c.update(url, "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), body]).toString("base64url");
}
export function unseal(sealed: string): string | null {
  const k = key(), raw = Buffer.from(sealed, "base64url");
  if (!k || raw.length < 29) return null;
  try {
    const d = createDecipheriv("aes-256-gcm", k, raw.subarray(0, 12));
    d.setAuthTag(raw.subarray(12, 28));
    return Buffer.concat([d.update(raw.subarray(28)), d.final()]).toString("utf8");
  } catch {
    return null;
  }
}

const MAX_BYTES = 6_000_000, TIMEOUT_MS = 8000;

/** Lit le fichier ; une redirection n'est suivie que vers une adresse iCal du même fournisseur. */
export async function readCalendar(address: string, fetchFn: typeof fetch = fetch): Promise<string> {
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  let target = calendarSource(address);
  for (let hop = 0; target && hop < 3; hop += 1) {
    const res = await fetchFn(target.url, { redirect: "manual", signal, cache: "no-store", headers: { accept: "text/calendar" } });
    if (res.status >= 300 && res.status < 400) {
      const next = calendarSource(new URL(res.headers.get("location") ?? "", target.url).href);
      target = next?.source === target.source ? next : null;
      continue;
    }
    if (!res.ok || !res.body) break;
    const chunks: Uint8Array[] = [];
    let size = 0;
    for await (const chunk of res.body as unknown as AsyncIterable<Uint8Array>) {
      size += chunk.byteLength;
      if (size > MAX_BYTES) throw new CalendarImportError("unreadable");
      chunks.push(chunk);
    }
    return Buffer.concat(chunks).toString("utf8");
  }
  throw new CalendarImportError("unreadable");
}

const pairs = (busy: Busy[]) => JSON.stringify(busy.map((b) => [b.start.toISOString(), b.end.toISOString()]));

/** Relie l'agenda : il est lu une première fois avant d'être enregistré. */
export async function linkCalendar(driverId: string, address: string, fetchFn: typeof fetch = fetch): Promise<number> {
  const target = calendarSource(address);
  if (!target) throw new CalendarImportError("address");
  let busy: Busy[];
  try {
    busy = busyTimes(await readCalendar(target.url, fetchFn));
  } catch {
    throw new CalendarImportError("unreadable");
  }
  const sealed = seal(target.url);
  if (!sealed) throw new CalendarImportError("unavailable");
  await withUser(driverId, (sql) => [sql`SELECT app.set_calendar_import(${target.source}, ${sealed})`]);
  await sqlOwner()`SELECT app.store_calendar_busy(${driverId}::uuid, ${sealed}, ${pairs(busy)}::jsonb)`;
  return busy.length;
}
export const unlinkCalendar = (driverId: string) => withUser(driverId, (sql) => [sql`SELECT app.remove_calendar_import()`]).then(() => undefined);
export const setCalendarBlock = (driverId: string, on: boolean) => withUser(driverId, (sql) => [sql`SELECT app.set_calendar_block(${on})`]).then(() => undefined);

export type CalendarImport = { source: CalendarSource; blockOnline: boolean; readAt: Date | null; failing: boolean };
export async function getCalendarImport(driverId: string): Promise<CalendarImport | null> {
  const [rows] = await withUser(driverId, (sql) => [sql`SELECT * FROM app.my_calendar_import()`]);
  const r = (rows as { source: CalendarSource; block_online: boolean; read_at: string | null; failures: number }[])[0];
  return r ? { source: r.source, blockOnline: r.block_online, readAt: r.read_at ? new Date(r.read_at) : null, failing: Number(r.failures) >= 3 } : null;
}

/** Heures occupées qui touchent la période demandée. Une panne n'empêche jamais d'ouvrir une page. */
export async function listBusy(driverId: string, from: Date, to: Date): Promise<Busy[]> {
  try {
    const [rows] = await withUser(driverId, (sql) => [sql`SELECT * FROM app.my_calendar_busy(${from.toISOString()}::timestamptz, ${to.toISOString()}::timestamptz)`]);
    return (rows as { starts_at: string; ends_at: string }[]).map((r) => ({ start: new Date(r.starts_at), end: new Date(r.ends_at) }));
  } catch (e) {
    console.error("[agenda personnel] lecture", (e as { code?: string }).code ?? (e as Error).name);
    return [];
  }
}

/** Relit les agendas en retard (la base espace les essais). Renvoie le nombre d'agendas lus. */
export async function refreshCalendars(driverId: string | null = null, fetchFn: typeof fetch = fetch): Promise<number> {
  const due = (await sqlOwner()`SELECT * FROM app.claim_calendar_imports(${driverId}::uuid)`) as { driver_id: string; sealed_url: string }[];
  const done = await Promise.all(due.map(async (d) => {
    const url = unseal(d.sealed_url);
    let busy: string | null = null;
    try { if (url) busy = pairs(busyTimes(await readCalendar(url, fetchFn))); } catch { /* noté comme un échec, sans l'adresse */ }
    await sqlOwner()`SELECT app.store_calendar_busy(${d.driver_id}::uuid, ${d.sealed_url}, ${busy}::jsonb)`;
    return busy !== null;
  }));
  return done.filter(Boolean).length;
}

/** Après la réponse, sans jamais faire échouer la page. */
export function scheduleCalendarRefresh(driverId: string | null = null): void {
  const run = () => refreshCalendars(driverId).then(() => undefined, (e: unknown) => console.error("[agenda personnel]", (e as Error).name));
  try { after(run); } catch { void run(); }
}
