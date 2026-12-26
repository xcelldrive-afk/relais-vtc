import { NoDriverProfileError, NotSignedInError, requireDriverId } from "@/lib/auth";
import { buildExpensesCsv, listExpenseMonths } from "@/lib/drivers/expenses";
import { lastMonths } from "@/lib/stats";

export const dynamic = "force-dynamic";
const headers = { "cache-control": "private, no-store", "referrer-policy": "no-referrer", "x-content-type-options": "nosniff", "x-robots-tag": "noindex, nofollow" };
const message = (status: number, text: string) => new Response(text, { status, headers: { ...headers, "content-type": "text/plain; charset=utf-8" } });

/** Les 12 derniers mois du chauffeur connecté ; aucun paramètre lu dans la demande. */
export async function GET(): Promise<Response> {
  let driverId: string;
  try {
    driverId = await requireDriverId();
  } catch (e) {
    return e instanceof NotSignedInError || e instanceof NoDriverProfileError ? message(401, "Connecte-toi à ton espace chauffeur.") : message(503, "Session momentanément indisponible.");
  }
  try {
    const months = await listExpenseMonths(driverId, lastMonths());
    return new Response(buildExpensesCsv(months), { headers: { ...headers, "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="relais-vtc-depenses-${months.at(-1)!.month}.csv"` } });
  } catch {
    return message(503, "Export momentanément indisponible. Réessaie plus tard.");
  }
}
