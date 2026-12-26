import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { myAccessRequest, type AccessRequest } from "@/lib/business-access";
import { withUser } from "@/lib/db";
import { hasFullApp } from "@/lib/pilot-config";
import { group, Row } from "@/components/ui";
import { BusinessAccessForm } from "./access-form";

export const metadata: Metadata = { title: "Espace entreprise", robots: { index: false, follow: false } };
const membershipSchema = z.array(z.object({ id: z.uuid(), name: z.string(), role: z.enum(["manager","booker"]), join_ref: z.uuid() }));

export default async function BusinessPage() {
  await connection();
  if (!hasFullApp(process.env)) notFound();
  const user = await getCurrentUser();
  if (!user) redirect("/connexion?espace=entreprise");
  let access: { memberships: z.infer<typeof membershipSchema>; request: AccessRequest | null } | null = null;
  if (user.emailVerified) {
    try {
      const [[memberships], request] = await Promise.all([withUser(user.id, (sql) => [
        sql`SELECT o.id, o.name, m.role, a.join_ref FROM app.business_orgs o
          JOIN app.business_members m ON m.org_id=o.id JOIN app.business_accounts a ON a.user_id=m.user_id WHERE m.user_id=${user.id} ORDER BY o.name,o.id`,
      ]), myAccessRequest(user.id)]);
      access = { memberships: membershipSchema.parse(memberships), request };
    } catch { /* Ne rien interpréter comme un accès si la lecture échoue. */ }
  }
  const member = !!access?.memberships.length, asked = access?.request;

  return <main className="mx-auto grid w-full max-w-2xl gap-8 px-5 py-8">
    <header className="grid gap-2">
      <h1 className="break-words text-[2rem] leading-[1.1] sm:text-[2.5rem]">Espace entreprise</h1>
      <p className="text-muted">{member ? "Préparez vos déplacements, validez le prix, puis suivez chaque course." : "Présentez votre société. Relais VTC la vérifie, puis ouvre votre espace."}</p>
    </header>
    {!user.emailVerified ? <p className="rounded-xl bg-accent-soft p-4">Vérifiez votre adresse e-mail avant d’accéder à cet espace.</p> :
      !access ? <p className="rounded-xl bg-accent-soft p-4">Impossible de vérifier votre accès pour le moment.</p> : <>
        {member && <section aria-labelledby="societes" className="grid gap-4">
          <h2 id="societes" className="text-lg">Vos entreprises</h2>
          <ul className={group}>
            {access.memberships.map((m) => <li key={m.id}><Row href={`/entreprises/${m.id}/brouillons`} detail={m.role === "manager" ? "Vous êtes référent" : "Vous êtes réservant"}>{m.name}</Row></li>)}
          </ul>
          <p className="text-sm text-muted">Référence de votre accès, si Relais VTC vous la demande : <code className="break-all">{access.memberships[0]!.join_ref}</code></p>
        </section>}
        {asked?.status === "pending" && <section aria-labelledby="demande" className="grid gap-4 border-t border-line pt-6">
          <h2 id="demande" className="text-lg">Demande en cours de vérification</h2>
          <dl className="grid gap-2 text-muted">
            <div className="flex justify-between gap-4"><dt>Société</dt><dd className="min-w-0 break-words text-right text-ink">{asked.company}</dd></div>
            <div className="flex justify-between gap-4"><dt>SIRET</dt><dd className="tabular-nums text-ink">{asked.siret}</dd></div>
          </dl>
          <p className="text-sm text-muted">Votre espace apparaît ici dès que la vérification est terminée. Relais VTC peut vous appeler au numéro indiqué.</p>
        </section>}
        {asked?.status === "declined" && <div role="status" className="grid gap-1 rounded-xl bg-accent-soft p-4"><p className="font-semibold">Votre demande n’a pas été acceptée</p><p className="break-words">{asked.note}</p></div>}
        {member || asked?.status === "pending"
          ? <details><summary className="min-h-11 cursor-pointer content-center font-semibold text-brand">{asked?.status === "pending" ? "Corriger ma demande" : "Demander l’accès pour une autre société"}</summary>
              <div className="mt-3"><BusinessAccessForm company={asked?.status === "pending" ? asked.company : undefined} siret={asked?.status === "pending" ? asked.siret : undefined} contact={asked?.contactName ?? user.name} phone={asked?.phone} /></div></details>
          : <BusinessAccessForm company={asked?.company} siret={asked?.siret} contact={asked?.contactName ?? user.name} phone={asked?.phone} again={asked?.status === "declined"} />}
      </>}
  </main>;
}
