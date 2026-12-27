import "server-only";
import { neon, type NeonQueryFunction, type NeonQueryPromise } from "@neondatabase/serverless";

/**
 * Accès à la base Neon.
 * - `sqlOwner` : rôle propriétaire. Réservé au serveur pour les tâches sans utilisateur (santé, webhooks, tâches planifiées).
 * - `withUser` : toutes les requêtes faites pour un utilisateur. Elles passent par le rôle app_user, soumis à la RLS,
 *   avec l'identifiant vérifié de l'utilisateur (jeton Neon Auth), dans une seule transaction.
 */

let client: NeonQueryFunction<false, false> | null = null;

export function sqlOwner(): NeonQueryFunction<false, false> {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL manquante");
  client ??= neon(url);
  return client;
}

export async function withUser<T extends NeonQueryPromise<false, false>[]>(
  userId: string,
  build: (sql: NeonQueryFunction<false, false>) => [...T],
) {
  if (!/^[0-9a-f-]{36}$/i.test(userId)) throw new Error("Identifiant utilisateur invalide");
  const sql = sqlOwner();
  const results = await sql.transaction([
    sql`SELECT set_config('app.user_id', ${userId}, true)`,
    sql`SET LOCAL ROLE app_user`,
    ...build(sql),
  ]);
  return results.slice(2);
}
