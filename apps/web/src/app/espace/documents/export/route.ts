/** Export CSV des documents d'un mois, pour le comptable. Seuls les documents que la base laisse lire au chauffeur. */
import { requireDriverId } from "@/lib/auth";
import { documentsCsv, listMonthDocuments, parseMonth } from "@/lib/documents/list";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  let driverId: string;
  try {
    driverId = await requireDriverId();
  } catch {
    return new Response("Connecte-toi pour exporter tes documents.", { status: 401, headers: { "cache-control": "no-store" } });
  }
  const month = parseMonth(new URL(req.url).searchParams.get("mois") ?? undefined);
  const csv = documentsCsv(await listMonthDocuments(driverId, month));
  return new Response(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="relais-vtc-documents-${month}.csv"`,
      "cache-control": "private, no-store",
    },
  });
}
