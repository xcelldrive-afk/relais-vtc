/** Messages entre les pages Relais VTC et l'appli. Tout le reste est ignoré. */
export type PageMessage =
  | { type: "position-start"; bookingId: string; token: string }
  | { type: "position-stop" }
  | { type: "position-status" }
  | { type: "availability-start"; token:string } | { type:"availability-stop" } | { type:"availability-status" }
  /** start : demande l'autorisation. status : ne demande jamais rien. */
  | { type: "push-start" }
  | { type: "push-status" }
  /** Micro, sur un appui dans la page. `voice-end` rend la phrase, `voice-abort` l'oublie. */
  | { type: "voice-start"; hints?: string[] } | { type: "voice-end" } | { type: "voice-abort" }
  /** Lire une question à voix haute, ou se taire. */
  | { type: "voice-say"; id: number; text: string } | { type: "voice-hush" }
  /** Revenir au choix « client ou chauffeur ». */
  | { type: "space-choose" };
export type VoiceEvent = { state: "heard"; text: string; others?: string[] } | { state: "error"; error: string } | { state: "end" } | { state: "said"; id: number };
export type PushState = { state: "on"; token: string } | { state: "off" | "denied" | "error" };
export type AvailabilityState={state:"off"|"starting"|"on"|"denied"|"error"|"stop-error"};
export type PositionState = { bookingId: string | null; state: "off" | "on" | "denied" | "error" | "stop-error" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function originOf(url: string): string | null {
  return /^(https:\/\/[a-z0-9.-]+)(?:[/?#]|$)/i.exec(url)?.[1]?.toLowerCase() ?? null;
}

/** Seules les pages de notre site peuvent piloter la position. */
export function parseMessage(data: string, pageUrl: string, site: string): PageMessage | null {
  if (originOf(pageUrl) !== site.toLowerCase() || data.length > 4000) return null;
  let m: unknown;
  try { m = JSON.parse(data); } catch { return null; }
  if (!m || typeof m !== "object") return null;
  const { type, bookingId, token, id, text, hints } = m as Record<string, unknown>;
  if(type==="availability-start"||type==="availability-stop"||type==="availability-status"){
    if(!/^https:\/\/[^/]+\/espace(?:[/?#]|$)/.test(pageUrl))return null;
    if(type==="availability-start")return typeof token==="string"&&/^[\w-]+\.[\w-]+$/.test(token)&&token.length<=600?{type,token}:null;
    return {type};
  }
  // Noms de lieux à attendre : des textes courts, rien d'autre.
  if (type === "voice-start" && Array.isArray(hints)) return { type, hints: hints.filter((h): h is string => typeof h === "string" && h.length > 1 && h.length <= 40).slice(0, 120) };
  if (type === "voice-start" || type === "voice-end" || type === "voice-abort" || type === "voice-hush") return { type };
  if (type === "voice-say") return typeof text === "string" && text.length > 0 && text.length <= 600 && typeof id === "number" && Number.isSafeInteger(id) ? { type, id, text } : null;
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
export const availabilityScript=(s:AvailabilityState):string=>`window.dispatchEvent(new CustomEvent("relais-availability",{detail:${JSON.stringify(s)}}));true;`;
export const pushScript = (s: PushState): string =>
  `window.dispatchEvent(new CustomEvent("relais-push",{detail:${JSON.stringify(s)}}));true;`;
export const voiceScript = (e: VoiceEvent): string =>
  `window.dispatchEvent(new CustomEvent("relais-voice",{detail:${JSON.stringify(e).replace(/[\u2028\u2029]/g, " ")}}));true;`;
/** Version 2 : notifications natives. Version 3 : espaces client et chauffeur. Version 4 : micro et voix. Version 5 : noms de lieux attendus. */
export const HELLO = "window.RelaisNative={version:6};true;";

/** Page à ouvrir depuis une notification : l'espace chauffeur seulement, jamais une adresse complète. */
export function pushPath(data: unknown): string | null {
  const url = data && typeof data === "object" ? (data as Record<string, unknown>).url : null;
  return typeof url === "string" && url.length <= 300 && !url.includes("..") && /^\/espace(?:[/?][\w\-./?=&%]*)?$/.test(url) ? url : null;
}
export const goScript = (path: string): string => `window.location.assign(${JSON.stringify(path)});true;`;
