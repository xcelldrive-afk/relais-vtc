import "server-only";
import { withUser } from "@/lib/db";
import { getPublicDriver } from "@/lib/public-booking";

export type PilotBookingPage =
  | { kind: "missing" }
  | { kind: "pending" | "tariff_missing" | "suspended"; slug: string }
  | { kind: "unavailable"; slug?: string }
  | { kind: "ready"; slug: string; href: string };

type Row = { slug: string; status: "pending" | "verified" | "suspended"; tariff: boolean };

/** Contrôle lecture seule, sous la session du chauffeur, sans changer l'état de sa fiche. */
export async function getPilotBookingPage(driverId: string): Promise<PilotBookingPage> {
  const [rows] = await withUser(driverId, (sql) => [sql`SELECT d.slug, d.status,
    EXISTS (SELECT 1 FROM app.driver_tariffs t WHERE t.driver_id = d.id) AS tariff
    FROM app.drivers d WHERE d.id = ${driverId}`]);
  const row = (rows as Row[] | undefined)?.[0];
  if (!row) return { kind: "missing" };
  const { slug, status, tariff } = row;
  if (status === "suspended") return { kind: "suspended", slug };
  if (status !== "verified") return { kind: "pending", slug };
  if (!tariff) return { kind: "tariff_missing", slug };
  // L'état métier ne suffit pas : vérifier la même lecture que celle du parcours passager.
  const page = await getPublicDriver(slug).catch(() => null);
  if (!page || page.slug !== slug) return { kind: "unavailable", slug };
  return { kind: "ready", slug, href: `/${encodeURIComponent(slug)}?vers=aeroport-nantes-atlantique` };
}
