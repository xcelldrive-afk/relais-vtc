/** Position envoyée par le chauffeur qui roule, après activation volontaire et pendant la course seulement. */
import { NextResponse } from "next/server";
import { requireDriverId } from "@/lib/auth";
import { setRidePosition, stopRidePosition } from "@/lib/live-ride";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };
const reply = (body: object, status = 200) => NextResponse.json(body, { status, headers: { "cache-control": "no-store" } });

async function driver(): Promise<string | null> {
  try { return await requireDriverId(); } catch { return null; }
}

export async function POST(req: Request, { params }: Ctx) {
  // Un formulaire d'un autre site ne peut pas envoyer ce type de contenu.
  if (!req.headers.get("content-type")?.startsWith("application/json")) return reply({ ok: false }, 415);
  const id = await driver();
  if (!id) return reply({ ok: false }, 401);
  const body: unknown = await req.json().catch(() => null);
  try {
    return (await setRidePosition(id, (await params).id, body)) ? reply({ ok: true }) : reply({ ok: false }, 409);
  } catch {
    return reply({ ok: false }, 503);
  }
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const id = await driver();
  if (!id) return reply({ ok: false }, 401);
  try { await stopRidePosition(id, (await params).id); return reply({ ok: true }); } catch { return reply({ ok: false }, 503); }
}
