import { NextResponse } from "next/server";
import { sqlOwner } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Contrôle de santé : le site répond et la base est joignable (aucune donnée personnelle renvoyée). */
export async function GET() {
  const started = Date.now();
  try {
    const sql = sqlOwner();
    const [row] = await sql`
      SELECT current_setting('server_version') AS postgres,
             (SELECT extversion FROM pg_extension WHERE extname = 'postgis') AS postgis,
             (SELECT count(*)::int FROM information_schema.tables WHERE table_schema = 'app') AS tables_app`;
    return NextResponse.json({ ok: true, base: row, ms: Date.now() - started });
  } catch (error) {
    console.error("Contrôle de santé : base injoignable", error);
    return NextResponse.json({ ok: false, erreur: "Base de données injoignable" }, { status: 503 });
  }
}
