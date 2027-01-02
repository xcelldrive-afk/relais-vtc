/** Vraies factures ou documents d'essai (0119). Réglé par XCELL, après l'accord du comptable. */
import { withUser } from "@/lib/db";

export type BillingState = { live: boolean; real: number; drivers: number; ready: number };
export async function getBillingState(adminId: string): Promise<BillingState | null> {
  try {
    const [rows] = await withUser(adminId, (sql) => [sql`SELECT app.admin_billing_state() AS s`]);
    return (rows as { s: BillingState }[])[0]?.s ?? null;
  } catch { return null; }
}
export async function setBillingLive(adminId: string, live: boolean, checked: boolean): Promise<void> {
  await withUser(adminId, (sql) => [sql`SELECT app.admin_set_billing_live(${live}, ${checked})`]);
}
