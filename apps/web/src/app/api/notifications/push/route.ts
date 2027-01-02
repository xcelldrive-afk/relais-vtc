/** Inscrit ou retire cet appareil des notifications push du chauffeur connecté. */
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { requireDriverId } from "@/lib/auth";
import { pushPublicKey, subscribePush, unsubscribePush } from "@/lib/push";
import { PUSH_COOKIE } from "@/lib/push-cookie";

export const dynamic = "force-dynamic";
const reply = (ok: boolean, status = 200) => NextResponse.json({ ok }, { status, headers: { "cache-control": "no-store" } });

export async function POST(req: Request) {
  if (!pushPublicKey()) return reply(false, 503);
  if (!req.headers.get("content-type")?.startsWith("application/json")) return reply(false, 415);
  let driverId: string;
  try { driverId = await requireDriverId(); } catch { return reply(false, 401); }
  const body: unknown = await req.json().catch(() => null);
  try {
    const id = await subscribePush(driverId, body);
    if (!id) return reply(false, 400);
    (await cookies()).set(PUSH_COOKIE, id, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 31_536_000 });
    return reply(true);
  } catch { return reply(false, 503); }
}

export async function DELETE() {
  let driverId: string;
  try { driverId = await requireDriverId(); } catch { return reply(false, 401); }
  const jar = await cookies();
  try {
    const id = jar.get(PUSH_COOKIE)?.value;
    if (id) await unsubscribePush(driverId, id);
    jar.delete(PUSH_COOKIE);
    return reply(true);
  } catch { return reply(false, 503); }
}
