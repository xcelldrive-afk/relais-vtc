/**
 * Notifications dans l'appli (app.notifications, créées par la base). Chacun ne lit que les siennes.
 */
import { withUser } from "@/lib/db";

export type AppNotification = { id: number; kind: string; title: string; body: string; link: string | null; createdAt: Date; read: boolean };

export async function listNotifications(driverId: string, limit = 50): Promise<AppNotification[]> {
  const [rows] = await withUser(driverId, (sql) => [
    sql`SELECT id, kind, title, body, link, created_at, read_at FROM app.notifications ORDER BY created_at DESC LIMIT ${limit}`,
  ]);
  return (rows as { id: string | number; kind: string; title: string; body: string; link: string | null; created_at: string | Date; read_at: string | null }[]).map(
    (r) => ({ id: Number(r.id), kind: r.kind, title: r.title, body: r.body, link: r.link, createdAt: new Date(r.created_at), read: r.read_at !== null }),
  );
}

export async function unreadCount(driverId: string): Promise<number> {
  const [rows] = await withUser(driverId, (sql) => [sql`SELECT count(*) AS n FROM app.notifications WHERE read_at IS NULL`]);
  return Number((rows as { n: string | number }[])[0]?.n ?? 0);
}

export async function emailAlertsOn(driverId: string): Promise<boolean> {
  const [rows] = await withUser(driverId, (sql) => [sql`SELECT email_alerts FROM app.drivers WHERE id = ${driverId}`]);
  return (rows as { email_alerts: boolean }[])[0]?.email_alerts ?? true;
}

export async function setEmailAlerts(driverId: string, on: boolean): Promise<void> {
  await withUser(driverId, (sql) => [sql`UPDATE app.drivers SET email_alerts = ${on} WHERE id = ${driverId}`]);
}

export async function markAllRead(driverId: string): Promise<void> {
  await withUser(driverId, (sql) => [sql`UPDATE app.notifications SET read_at = now() WHERE read_at IS NULL`]);
}

export async function markRead(driverId: string, id: string | number): Promise<void> {
  const n = Number(id);
  if (!Number.isSafeInteger(n) || n <= 0) return;
  await withUser(driverId, (sql) => [sql`UPDATE app.notifications SET read_at = now() WHERE id = ${n} AND read_at IS NULL`]);
}
