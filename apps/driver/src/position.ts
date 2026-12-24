/** Règles d'envoi, sans dépendance native : testées seules. */
export const SEND_EVERY_MS = 10_000;
export type Session = { bookingId: string; token: string };
export type Fix = { lat: number; lon: number; at: number };

export function parseSession(raw: string | null): Session | null {
  try {
    const s = JSON.parse(raw ?? "null") as Partial<Session> | null;
    return typeof s?.bookingId === "string" && typeof s.token === "string" ? { bookingId: s.bookingId, token: s.token } : null;
  } catch { return null; }
}

/** 401 : jeton refusé ou expiré. 409 : course terminée ou confiée à un autre. Dans les deux cas, on coupe la position. */
export const mustStop = (status: number): boolean => status === 401 || status === 409;

export async function sendFix(site: string, s: Session, f: Fix, headers: Record<string, string>, fetchFn: typeof fetch = fetch): Promise<"sent" | "stop" | "retry"> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), 8_000);
  try {
    const res = await fetchFn(`${site}/api/position`, {
      method: "POST", credentials: "omit", redirect: "error", signal: abort.signal,
      headers: { ...headers, "content-type": "application/json", authorization: `Bearer ${s.token}` },
      body: JSON.stringify({ lat: f.lat, lon: f.lon }),
    });
    return res.ok ? "sent" : mustStop(res.status) ? "stop" : "retry";
  } catch { return "retry"; } finally { clearTimeout(timer); }
}
