/** Liens d'invitation des chauffeurs pendant l'essai privé (migration 0115). */
import "server-only";
import { sqlOwner, withUser } from "@/lib/db";
import { isInvited } from "@/lib/private-access";

const TOKEN = /^[A-Za-z0-9_-]{24}$/, UUID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
export const INVITE_DAYS = [7, 14, 30] as const;
export type DriverInvite = { id: string; token: string; label: string | null; maxUses: number; used: number; expiresAt: Date; revoked: boolean; open: boolean };

/** Invité par la liste du serveur, ou par un lien déjà utilisé. Hors essai privé : toujours vrai, sans lecture de la base. */
export async function mayEnter(email: string | null | undefined, driver = true): Promise<boolean> {
  if (isInvited(email, process.env, driver)) return true;
  if (!email?.trim()) return false;
  return ((await sqlOwner()`SELECT app.is_invited(${email}) AS ok`) as { ok: boolean }[])[0]?.ok === true;
}

export async function inviteOpen(token: string | undefined): Promise<boolean> {
  if (!token || !TOKEN.test(token)) return false;
  return ((await sqlOwner()`SELECT app.driver_invite_open(${token}) AS ok`) as { ok: boolean }[])[0]?.ok === true;
}

/** Prend une place du lien pour cette adresse ; faux si le lien est coupé, expiré ou complet. */
export async function claimInvite(token: string, email: string): Promise<boolean> {
  if (!TOKEN.test(token)) return false;
  return ((await sqlOwner()`SELECT app.claim_driver_invite(${token}, ${email}) AS ok`) as { ok: boolean }[])[0]?.ok === true;
}

type Row = { id: string; token: string; label: string | null; max_uses: number; used: number; expires_at: string | Date; revoked: boolean; open: boolean };
export async function listInvites(adminId: string): Promise<DriverInvite[]> {
  const [rows] = await withUser(adminId, (sql) => [sql`SELECT * FROM app.admin_driver_invites()`]);
  return (rows as Row[]).map((r) => ({ id: r.id, token: r.token, label: r.label, maxUses: Number(r.max_uses), used: Number(r.used), expiresAt: new Date(r.expires_at), revoked: r.revoked, open: r.open }));
}

export async function createInvite(adminId: string, input: { label: string; maxUses: number; days: number }): Promise<void> {
  await withUser(adminId, (sql) => [sql`SELECT app.admin_create_driver_invite(${input.label}, ${input.maxUses}, ${input.days})`]);
}

export async function revokeInvite(adminId: string, id: string): Promise<boolean> {
  if (!UUID.test(id)) return false;
  try {
    await withUser(adminId, (sql) => [sql`SELECT app.admin_revoke_driver_invite(${id}::uuid)`]);
    return true;
  } catch (e) {
    if ((e as { code?: string }).code === "P0002") return false;
    throw e;
  }
}

/** Message prêt à envoyer. Il dit la vérité sur l'essai : vraies courses, paiement direct, fiche à vérifier. */
export const inviteMessage = (url: string) =>
  `Salut ! Je t'invite à tester Relais VTC, l'appli d'entraide entre chauffeurs VTC indépendants, en conditions réelles.\n\nCrée ton compte ici : ${url}\n\nPrépare ta carte VTC, ton attestation d'assurance RC pro et ton SIRET : je vérifie chaque fiche avant la première course. Le client te paie directement, rien n'est prélevé dans l'appli pendant l'essai.`;
