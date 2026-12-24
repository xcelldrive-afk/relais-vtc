import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { derivedKey } from "@/lib/derived-secret";

/**
 * Jeton de l'appli mobile : permet seulement d'envoyer la position d'une course précise, 12 h au plus.
 * Il n'ouvre ni l'espace ni aucune lecture ; la base refuse de toute façon une course finie ou confiée à un autre.
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const LIFE_MS = 12 * 3600_000;
const sign = (body: string): Buffer | null => {
  const key = derivedKey("position-token-v2");
  return key && createHmac("sha256", key).update(body).digest();
};

export function createPositionToken(driverId: string, bookingId: string, sessionId: string, now = Date.now()): string | null {
  if (!UUID.test(driverId) || !UUID.test(bookingId) || !UUID.test(sessionId)) return null;
  const body = Buffer.from(JSON.stringify([driverId, bookingId, sessionId, now + LIFE_MS])).toString("base64url");
  const mac = sign(body);
  return mac && `${body}.${mac.toString("base64url")}`;
}

export function readPositionToken(token: string, now = Date.now()): { driverId: string; bookingId: string; sessionId: string } | null {
  if (token.length > 600) return null;
  const [body, mac, extra] = token.split(".");
  if (!body || !mac || extra !== undefined) return null;
  const expected = sign(body), got = Buffer.from(mac, "base64url");
  if (!expected || got.length !== expected.length || !timingSafeEqual(got, expected)) return null;
  try {
    const [driverId, bookingId, sessionId, until] = JSON.parse(Buffer.from(body, "base64url").toString()) as [string, string, string, number];
    return typeof until === "number" && until > now && UUID.test(driverId) && UUID.test(bookingId) && UUID.test(sessionId) ? { driverId, bookingId, sessionId } : null;
  } catch { return null; }
}
