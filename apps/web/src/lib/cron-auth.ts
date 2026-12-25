import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";

/** Tâche planifiée : « Authorization: Bearer <CRON_SECRET> ». Renvoie le refus à rendre, ou null si l'appel est autorisé. Sans clé, fermé. */
export function cronRefusal(req: Request): NextResponse | null {
  const secret = process.env.CRON_SECRET ?? "";
  if (secret.length < 16) return NextResponse.json({ ok: false, erreur: "Tâche planifiée non configurée" }, { status: 503 });
  const expected = Buffer.from(`Bearer ${secret}`), got = Buffer.from(req.headers.get("authorization") ?? "");
  return got.length === expected.length && timingSafeEqual(got, expected) ? null : NextResponse.json({ ok: false }, { status: 401 });
}
