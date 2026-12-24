import "server-only";
import { after } from "next/server";
import webpush from "web-push";
import { sqlOwner, withUser } from "@/lib/db";
import { emailSummary } from "@/lib/email/share-emails";

/**
 * Notifications push (migration 0081). Inactives tant que les deux clés VAPID ne sont pas dans l'environnement.
 * L'écran verrouillé peut être vu par d'autres : date et montant seulement, jamais d'adresse ni de nom de client.
 */
const HOSTS = [/^fcm\.googleapis\.com$/, /^(?:[a-z0-9-]+\.)*push\.apple\.com$/, /^(?:[a-z0-9-]+\.)*push\.services\.mozilla\.com$/, /^(?:[a-z0-9-]+\.)*notify\.windows\.com$/];

/** Seuls les services des navigateurs sont acceptés : le serveur ne doit pas pouvoir être envoyé vers une autre adresse. */
export function allowedEndpoint(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 1000) return false;
  try {
    const u = new URL(value);
    return u.protocol === "https:" && u.port === "" && !u.username && !u.password && HOSTS.some((h) => h.test(u.hostname));
  } catch { return false; }
}

const keys = () => {
  const pub = process.env.RELAIS_VAPID_PUBLIC_KEY?.trim(), priv = process.env.RELAIS_VAPID_PRIVATE_KEY?.trim(), subject = process.env.RELAIS_VAPID_SUBJECT?.trim();
  return pub && priv && subject ? { publicKey: pub, privateKey: priv, subject } : null;
};
export const pushPublicKey = (): string | null => keys()?.publicKey ?? null;

export async function subscribePush(driverId: string, body: unknown): Promise<string | null> {
  const s = body as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } } | null;
  const p256dh = s?.keys?.p256dh, auth = s?.keys?.auth, endpoint = s?.endpoint;
  if (!allowedEndpoint(endpoint) || typeof p256dh !== "string" || !/^[\w-]{40,200}=*$/.test(p256dh) || typeof auth !== "string" || !/^[\w-]{10,100}=*$/.test(auth)) return null;
  const [rows] = await withUser(driverId, (sql) => [sql`SELECT app.push_subscribe(${endpoint}, ${p256dh}, ${auth}) AS id`]);
  return (rows as { id: string }[])[0]?.id ?? null;
}

export async function unsubscribePush(driverId: string, id: string): Promise<void> {
  if (/^[0-9a-f-]{36}$/i.test(id)) await withUser(driverId, (sql) => [sql`SELECT app.push_unsubscribe(${id})`]);
}

type Claimed = { kind: string; title: string; body: string; link: string | null; share_id: string | null; endpoint: string; p256dh: string; auth: string };
export const pushPayload = (r: Pick<Claimed, "kind" | "title" | "body" | "link" | "share_id">) => r.kind === "new_offer"
  ? { title: r.title, body: emailSummary(r.body), url: r.share_id ? `/espace/propositions/offre/${r.share_id}` : "/espace/propositions" }
  : { title: r.title, body: "Ouvre Relais VTC pour voir la course.", url: r.link ?? "/espace/notifications" };

/** Envoie les notifications en attente. La base ne rend chaque notification qu'une fois. */
export async function flushPush(): Promise<number> {
  const vapidDetails = keys();
  if (!vapidDetails) return 0;
  const rows = (await sqlOwner()`SELECT * FROM app.claim_push_batch()`) as Claimed[];
  const results = await Promise.allSettled(rows.filter((r) => allowedEndpoint(r.endpoint)).map(async (r) => {
    try {
      await webpush.sendNotification({ endpoint: r.endpoint, keys: { p256dh: r.p256dh, auth: r.auth } }, JSON.stringify(pushPayload(r)), { vapidDetails, TTL: 900, urgency: "high", timeout: 5000 });
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      // Appareil désinscrit : on l'oublie. Autre panne : la notification reste visible dans l'appli.
      if (code === 404 || code === 410) await sqlOwner()`SELECT app.push_forget(${r.endpoint})`;
      throw e;
    }
  }));
  return results.filter((r) => r.status === "fulfilled").length;
}

/** Après la réponse au chauffeur, sans jamais bloquer ni faire échouer son action. */
export function schedulePush(): void {
  if (!keys()) return;
  const run = () => flushPush().then(() => {}, (e: unknown) => console.error("[push]", (e as Error).name));
  try { after(run); } catch { void run(); }
}
