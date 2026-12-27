/** Messages entre les pages Relais VTC et l'appli. Tout le reste est ignoré. */
export type PageMessage =
  | { type: "position-start"; bookingId: string; token: string }
  | { type: "position-stop" }
  | { type: "position-status" }
  /** start : demande l'autorisation. status : ne demande jamais rien. */
  | { type: "push-start" }
  | { type: "push-status" }
  /** Revenir au choix « client ou chauffeur ». */
  | { type: "space-choose" };
export type PushState = { state: "on"; token: string } | { state: "off" | "denied" | "error" };
export type PositionState = { bookingId: string | null; state: "off" | "on" | "denied" | "error" | "stop-error" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function originOf(url: string): string | null {
  return /^(https:\/\/[a-z0-9.-]+)(?:[/?#]|$)/i.exec(url)?.[1]?.toLowerCase() ?? null;
}

/** Seules les pages de notre site peuvent piloter la position. */
export function parseMessage(data: string, pageUrl: string, site: string): PageMessage | null {
  if (originOf(pageUrl) !== site.toLowerCase() || data.length > 2000) return null;
  let m: unknown;
  try { m = JSON.parse(data); } catch { return null; }
  if (!m || typeof m !== "object") return null;
  const { type, bookingId, token } = m as Record<string, unknown>;
  if (type === "position-stop" || type === "position-status" || type === "push-start" || type === "push-status" || type === "space-choose") return { type };
  if (type === "position-start" && typeof bookingId === "string" && UUID.test(bookingId) && typeof token === "string" && /^[\w-]+\.[\w-]+$/.test(token) && token.length <= 600) return { type, bookingId, token };
  return null;
}

/** Dans l'appli : notre site (et la page d'accès Vercel en test). Dehors : GPS, téléphone, messages, autres sites. */
export function openInside(url: string, site: string): boolean {
  const origin = originOf(url);
  return url === "about:blank" || origin === site.toLowerCase() || origin === "https://vercel.com";
}
export const canOpenOutside = (url: string): boolean => /^(https|tel|sms|mailto|geo|waze|comgooglemaps|whatsapp):/i.test(url);

/** Prévient la page. L'état est encodé en JSON : rien d'autre n'est exécuté. */
export const stateScript = (s: PositionState): string =>
  `window.dispatchEvent(new CustomEvent("relais-position",{detail:${JSON.stringify(s)}}));true;`;
export const pushScript = (s: PushState): string =>
  `window.dispatchEvent(new CustomEvent("relais-push",{detail:${JSON.stringify(s)}}));true;`;
/** Version 2 : notifications natives. Version 3 : espaces client et chauffeur. */
export const HELLO = "window.RelaisNative={version:3};true;";

/** Page à ouvrir depuis une notification : l'espace chauffeur seulement, jamais une adresse complète. */
export function pushPath(data: unknown): string | null {
  const url = data && typeof data === "object" ? (data as Record<string, unknown>).url : null;
  return typeof url === "string" && url.length <= 300 && !url.includes("..") && /^\/espace(?:[/?][\w\-./?=&%]*)?$/.test(url) ? url : null;
}
export const goScript = (path: string): string => `window.location.assign(${JSON.stringify(path)});true;`;
