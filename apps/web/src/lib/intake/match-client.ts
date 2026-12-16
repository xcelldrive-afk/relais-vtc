/**
 * Retrouve un client du chauffeur à partir de son numéro (9 derniers chiffres, quel que soit le format enregistré).
 * Passe par withUser : la RLS limite la recherche aux clients de ce chauffeur.
 */
import { withUser } from "@/lib/db";

export type MatchedClient = { id: string; fullName: string; rideCount: number };

export async function findClientByPhone(userId: string, phoneE164: string): Promise<MatchedClient | null> {
  const last9 = phoneE164.replace(/\D/g, "").slice(-9);
  if (last9.length < 9) return null;
  const [rows] = await withUser(userId, (sql) => [
    sql`SELECT c.id, c.full_name, (SELECT count(*) FROM app.bookings b WHERE b.client_id = c.id) AS rides
        FROM app.clients c
        WHERE right(regexp_replace(coalesce(c.phone, ''), '\\D', '', 'g'), 9) = ${last9}
        ORDER BY c.created_at DESC
        LIMIT 1`,
  ]);
  const row = (rows as { id: string; full_name: string; rides: string | number }[] | undefined)?.[0];
  return row ? { id: row.id, fullName: row.full_name, rideCount: Number(row.rides) } : null;
}
