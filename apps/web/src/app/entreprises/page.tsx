import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { withUser } from "@/lib/db";
import { isDriverPilot } from "@/lib/pilot-config";
import { BusinessAccessForm } from "./access-form";

export const metadata: Metadata = { title: "Espace entreprise", robots: { index: false, follow: false } };
const accountSchema = z.array(z.object({ join_ref: z.uuid() })).max(1);
const membershipSchema = z.array(z.object({ id: z.uuid(), name: z.string(), role: z.enum(["manager","booker"]) }));

export default async function BusinessPage() {
  await connection();
  if (!isDriverPilot(process.env)) notFound();
  const user = await getCurrentUser();
  if (!user) redirect("/connexion");
  let access: { reference?: string; memberships: z.infer<typeof membershipSchema> } | null = null;
  if (user.emailVerified) {
    try {
      const [accounts, memberships] = await withUser(user.id, (sql) => [
        sql`SELECT join_ref FROM app.business_accounts WHERE user_id = ${user.id}`,
        sql`SELECT o.id, o.name, m.role FROM app.business_orgs o
          JOIN app.business_members m ON m.org_id=o.id WHERE m.user_id=${user.id} ORDER BY o.name,o.id`,
      ]);
      access = { reference: accountSchema.parse(accounts)[0]?.join_ref, memberships: membershipSchema.parse(memberships) };
    } catch { /* Ne rien interpréter comme un accès si la lecture échoue. */ }
  }

  return <main className="mx-auto grid w-full max-w-2xl gap-5 px-5 py-8">
    <header className="grid gap-2">
      <p className="text-sm font-bold text-brand">Pilote · Comptes entreprises</p>
      <h1 className="break-words text-[2rem] leading-[1.1] sm:text-[2.5rem]">Espace entreprise</h1>
      <p className="text-muted">Cet espace sépare les accès de chaque société. Prépare les déplacements en brouillon. La réservation et la facturation ne sont pas encore ouvertes ici.</p>
    </header>
    {!user.emailVerified ? <p className="rounded-xl bg-accent-soft p-4">Vérifie ton adresse e-mail avant d’accéder à cet espace.</p> :
      !access ? <p className="rounded-xl bg-accent-soft p-4">Impossible de vérifier ton accès pour le moment.</p> : (
        <section className="grid gap-3 rounded-xl border border-line bg-raised p-4">
          <h2 className="text-xl font-bold">Tes entreprises</h2>
          {access.memberships.length ? <ul className="grid gap-2">
            {access.memberships.map((m) => <li key={m.id} className="rounded-xl bg-sunken p-3"><strong>{m.name}</strong> · {m.role === "manager" ? "Référent" : "Réservant"}<Link className="mt-1 block text-sm font-bold text-brand hover:underline" href={`/entreprises/${m.id}/centres-de-couts`}>Centres de coûts de {m.name}</Link><Link className="mt-1 block text-sm font-bold text-brand hover:underline" href={`/entreprises/${m.id}/brouillons`}>Brouillons de {m.name}</Link></li>)}
          </ul> : <p>Aucune entreprise rattachée.</p>}
          {access.reference ? <>
            <p className="text-sm text-muted">Transmets cette référence à l’administration Relais VTC pour demander un rattachement. Elle ne donne aucun accès à elle seule.</p>
            <code className="break-all rounded-lg bg-sunken p-2 text-sm">{access.reference}</code>
          </> : <BusinessAccessForm />}
        </section>
      )}
  </main>;
}
