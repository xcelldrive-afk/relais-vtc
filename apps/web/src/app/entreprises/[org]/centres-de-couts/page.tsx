import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { withUser } from "@/lib/db";
import { isDriverPilot } from "@/lib/pilot-config";
import { ArchiveCenterForm, CostCenterForm } from "./forms";

export const metadata: Metadata = { title: "Centres de coûts", robots: { index: false, follow: false } };
const membershipSchema = z.array(z.object({ name: z.string(), role: z.enum(["manager", "booker"]) })).max(1);
const centerSchema = z.array(z.object({ id: z.uuid(), code: z.string(), label: z.string(), archived: z.boolean() }));

export default async function CostCenters({ params }: { params: Promise<{ org: string }> }) {
  await connection();
  if (!isDriverPilot(process.env)) notFound();
  const user = await getCurrentUser();
  if (!user) redirect("/connexion");
  if (!user.emailVerified) redirect("/entreprises");
  const { org } = await params;
  if (!z.uuid().safeParse(org).success) notFound();

  const data = await withUser(user.id, (sql) => [
    sql`SELECT o.name, m.role FROM app.business_orgs o JOIN app.business_members m ON m.org_id=o.id
      WHERE o.id=${org}::uuid AND m.user_id=${user.id}`,
    sql`SELECT id, code, label, archived_at IS NOT NULL AS archived FROM app.business_cost_centers
      WHERE org_id=${org}::uuid ORDER BY archived, code`,
  ]).then(([membership, centers]) => ({
    member: membershipSchema.parse(membership)[0],
    centers: centerSchema.parse(centers),
  })).catch(() => null);
  const back = <Link href="/entreprises" className="text-sm font-bold text-brand hover:underline">← Mes entreprises</Link>;
  if (!data) return <main className="mx-auto grid max-w-2xl gap-4 px-5 py-8">
    {back}<h1 className="text-2xl font-bold">Centres de coûts</h1>
    <p role="status">Impossible de charger cet espace pour le moment.</p>
  </main>;
  if (!data.member) notFound();
  const manager = data.member.role === "manager";
  return <main className="mx-auto grid w-full max-w-2xl gap-5 px-5 py-8">
    {back}
    <header className="grid gap-2">
      <p className="text-sm font-bold text-brand">Pilote · {data.member.name}</p>
      <h1 className="font-display text-3xl font-bold">Centres de coûts</h1>
      <p className="text-muted">Prépare les codes internes qui serviront à rattacher les déplacements de cette entreprise. Aucune course n’est créée ici.</p>
    </header>
    <section className="grid gap-3 rounded-xl border border-line bg-raised p-4">
      <h2 className="text-xl font-bold">Liste des centres</h2>
      {!manager && <p className="text-sm text-muted">Tu peux consulter les centres. Seul un référent peut les gérer.</p>}
      {!data.centers.length ? <p>Aucun centre de coûts enregistré.</p> : <ul className="grid gap-2">
        {data.centers.map((center) => <li key={center.id} className="grid gap-2 rounded-xl bg-sunken p-3">
          <div className="break-words"><strong>{center.code}</strong> · {center.label} {center.archived && <span className="text-sm text-muted">(archivé)</span>}</div>
          {manager && !center.archived && <ArchiveCenterForm org={org} id={center.id} code={center.code} />}
        </li>)}
      </ul>}
    </section>
    {manager && <section className="grid gap-3 rounded-xl border border-line bg-raised p-4">
      <h2 className="text-xl font-bold">Nouveau centre</h2>
      <p className="text-sm text-muted">Un code ne peut pas être réutilisé après archivage.</p>
      <CostCenterForm org={org} />
    </section>}
  </main>;
}
