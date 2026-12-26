import "server-only";
import { withUser } from "@/lib/db";

export async function getWhatsAppPreference(driverId: string): Promise<boolean> {
  const [rows] = await withUser(driverId, sql => [
    sql`SELECT opted_in FROM app.driver_whatsapp_preferences WHERE driver_id = ${driverId}`,
  ]);
  return (rows as { opted_in: boolean }[])[0]?.opted_in === true;
}

export async function saveWhatsAppPreference(driverId: string, optedIn: boolean): Promise<void> {
  await withUser(driverId, sql => [
    sql`INSERT INTO app.driver_whatsapp_preferences (driver_id, opted_in) VALUES (${driverId}, ${optedIn})
        ON CONFLICT (driver_id) DO UPDATE SET opted_in = EXCLUDED.opted_in, updated_at = now()`,
  ]);
}
