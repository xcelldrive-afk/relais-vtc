import "server-only";
import { sqlOwner } from "@/lib/db";

/**
 * Notifications de l'appli mobile, par le service d'Expo (qui les remet à Apple et à Google).
 * Même règle que sur le web : date et montant seulement. EXPO_ACCESS_TOKEN est facultatif (« Enhanced security » d'Expo).
 */
const API = "https://exp.host/--/api/v2/push/";
export const isAppToken = (v: unknown): v is string => typeof v === "string" && /^Expo(?:nent)?PushToken\[[\w-]{10,100}\]$/.test(v);

export type AppMessage = { token: string; title: string; body: string; url: string };
type Ticket = { status?: string; id?: string; details?: { error?: string } };

async function call<T>(path: "send" | "getReceipts", body: unknown, fetchFn: typeof fetch): Promise<T | null> {
  const access = process.env.EXPO_ACCESS_TOKEN?.trim();
  for (let attempt = 0; ; attempt++) {
    const res = await fetchFn(API + path, {
      method: "POST", redirect: "error", signal: AbortSignal.timeout(5000), body: JSON.stringify(body),
      headers: { "content-type": "application/json", accept: "application/json", ...(access ? { authorization: `Bearer ${access}` } : {}) },
    });
    if (res.ok) return ((await res.json()) as { data?: T }).data ?? null;
    // Seul un refus net est réessayé : après une coupure, le message est peut-être déjà parti.
    if (attempt > 0 || (res.status !== 429 && res.status < 500)) { console.error("[push-app]", path, res.status); return null; }
    await new Promise((r) => setTimeout(r, 1000));
  }
}

const gone = (t: Ticket | undefined): boolean => t?.details?.error === "DeviceNotRegistered";

export async function sendToApp(messages: AppMessage[], fetchFn: typeof fetch = fetch): Promise<number> {
  let sent = 0;
  for (let i = 0; i < messages.length; i += 100) {
    const lot = messages.slice(i, i + 100);
    const tickets = await call<Ticket[]>("send", lot.map((m) => ({
      to: m.token, title: m.title, body: m.body, data: { url: m.url }, sound: "default", priority: "high", channelId: "courses", ttl: 900,
    })), fetchFn).catch(() => null);
    if (!Array.isArray(tickets)) continue;
    await Promise.allSettled(tickets.map(async (t, n) => {
      const token = lot[n]?.token;
      if (!token) return;
      if (t.status === "ok") { sent++; if (t.id) await sqlOwner()`SELECT app.push_ticket(${token}, ${t.id})`; }
      else if (gone(t)) await sqlOwner()`SELECT app.push_forget(${token})`;
      else console.error("[push-app]", t.details?.error ?? "refus");
    }));
  }
  return sent;
}

/** Accusés d'Apple et de Google, disponibles environ 15 minutes après l'envoi : on oublie les applis désinstallées. */
export async function checkAppReceipts(fetchFn: typeof fetch = fetch): Promise<void> {
  const rows = (await sqlOwner()`SELECT * FROM app.claim_push_tickets()`) as { endpoint: string; ticket: string }[];
  if (rows.length === 0) return;
  const receipts = await call<Record<string, Ticket>>("getReceipts", { ids: rows.map((r) => r.ticket) }, fetchFn);
  for (const r of rows) {
    const receipt = receipts?.[r.ticket];
    if (gone(receipt)) await sqlOwner()`SELECT app.push_forget(${r.endpoint})`;
    else if (receipt?.status === "error") console.error("[push-app] accusé", receipt.details?.error ?? "erreur");
  }
}
