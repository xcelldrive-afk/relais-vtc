import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { withUser } from "@/lib/db";
import { isDriverPilot } from "@/lib/pilot-config";
import { DraftForm } from "./form";

export const metadata: Metadata = { title: "Brouillons de réservation", robots: { index: false, follow: false } };
const memberSchema = z.array(z.object({ name: z.string(), role: z.enum(["manager", "booker"]) })).max(1);
const centerSchema = z.object({ id: z.uuid(), code: z.string(), label: z.string() });
const draftSchema = z.object({
  id: z.uuid(), center_id: z.uuid(), code: z.string(), date: z.string(), pickup: z.string(),
  dropoff: z.string(), passengers: z.number().int().min(1).max(8), archived: z.boolean(),
});

export default async function BusinessDraftsPage({ params }: { params: Promise<{ org: string }> }) {
  await connection();
  if (!isDriverPilot(process.env)) notFound();
  const user = await getCurrentUser();
  if (!user) redirect("/connexion");
  if (!user.emailVerified) redirect("/entreprises");
  const { org } = await params;
  if (!z.uuid().safeParse(org).success) notFound();

  const data = await withUser(user.id, (sql) => [
    sql`SELECT o.name,m.role FROM app.business_orgs o JOIN app.business_members m ON m.org_id=o.id
      WHERE o.id=${org}::uuid AND m.user_id=${user.id}`,
    sql`SELECT id,code,label FROM app.business_cost_centers WHERE org_id=${org}::uuid AND archived_at IS NULL ORDER BY code`,
    sql`SELECT d.id,d.center_id,c.code,c.archived_at IS NOT NULL AS archived,
      to_char(d.pickup_at_paris,'YYYY-MM-DD"T"HH24:MI') AS date,d.pickup,d.dropoff,d.passengers
      FROM app.business_ride_drafts d JOIN app.business_cost_centers c ON c.org_id=d.org_id AND c.id=d.center_id
      WHERE d.org_id=${org}::uuid ORDER BY d.updated_at DESC,d.id LIMIT 51`,
  ]).then(([members, centers, drafts]) => ({
    member: memberSchema.parse(members)[0],
    centers: z.array(centerSchema).parse(centers),
    drafts: z.array(draftSchema).parse(drafts),
  })).catch(() => null);

  const back = <Link href="/entreprises" className="text-sm font-bold text-brand hover:underline">← Mes entreprises</Link>;
  if (!data) return <main className="mx-auto grid max-w-2xl gap-4 px-5 py-8">
    {back}<h1 className="text-2xl font-bold">Brouillons de réservation</h1>
    <p role="status">Impossible de charger cet espace pour le moment.</p>
  </main>;
  if (!data.member) notFound();
  return <main className="mx-auto grid w-full max-w-2xl gap-5 px-5 py-8">
    {back}
    <header className="grid gap-2">
      <p className="text-sm font-bold text-brand">Pilote · {data.member.name}</p>
      <h1 className="font-display text-3xl font-bold">Brouillons de réservation</h1>
      <p className="text-muted">Prépare un déplacement sans le réserver. Aucun chauffeur n’est prévenu et aucun paiement n’est demandé.</p>
    </header>
    <section className="grid gap-3 rounded-xl border border-line bg-raised p-4">
      <h2 className="text-xl font-bold">Nouveau brouillon</h2>
      {data.centers.length ? <DraftForm org={org} centers={data.centers} /> : <p>
        Un centre de coûts actif est nécessaire. <Link className="font-bold text-brand underline"
          href={`/entreprises/${org}/centres-de-couts`}>Ouvrir les centres de coûts</Link>.
      </p>}
    </section>
    <section className="grid gap-3 rounded-xl border border-line bg-raised p-4">
      <h2 className="text-xl font-bold">{data.member.role === "manager" ? "Brouillons de l’entreprise" : "Mes brouillons"}</h2>
      {data.drafts.length > 50 && <p className="text-sm text-muted">Les 50 derniers brouillons sont affichés.</p>}
      {!data.drafts.length ? <p>Aucun brouillon enregistré.</p> : <ul className="grid gap-2">
        {data.drafts.slice(0, 50).map(d => <li key={d.id} className="grid gap-2 rounded-xl bg-sunken p-3">
          <p className="break-words font-bold">{d.pickup} → {d.dropoff}</p>
          <p className="text-sm text-muted">{d.date.slice(0, 10).split("-").reverse().join("/")} à {d.date.slice(11)} (Paris) · {d.passengers} passager{d.passengers > 1 ? "s" : ""} · {d.code}{d.archived ? " (archivé)" : ""}</p>
          {data.centers.length > 0 && <details>
            <summary className="mb-3 cursor-pointer text-sm font-bold text-brand">Modifier ce brouillon</summary>
            <DraftForm org={org} centers={data.centers} draft={d} />
          </details>}
        </li>)}
      </ul>}
    </section>
  </main>;
}
