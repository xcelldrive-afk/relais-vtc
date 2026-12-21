import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { z } from "zod";
import { adminIdOrNotFound } from "@/lib/admin-guard";
import { withUser } from "@/lib/db";
import { isDriverPilot } from "@/lib/pilot-config";
import { BusinessMemberForm, BusinessOrgForm } from "./forms";

export const metadata: Metadata = { title: "Comptes entreprises", robots: { index: false, follow: false } };
const schema = z.array(z.object({ id: z.uuid(), name: z.string(), members: z.number().int().nonnegative() })).max(100);

async function listOrgs(adminId: string) {
  try {
    const [rows] = await withUser(adminId, (sql) => [sql`SELECT app.admin_business_orgs() AS data`]);
    return schema.parse(rows[0]?.data);
  } catch { return null; }
}

export default async function BusinessAdminPage() {
  await connection();
  if (!isDriverPilot(process.env)) notFound();
  const id = await adminIdOrNotFound();
  const orgs = await listOrgs(id);
  return <main className="mx-auto grid w-full max-w-4xl gap-5 px-5 py-8">
    <Link href="/admin" className="w-fit font-semibold text-brand underline">← Administration</Link>
    <header className="grid gap-2">
      <p className="text-sm font-bold text-brand">Pilote · Gestion des accès</p>
      <h1 className="font-display text-3xl font-bold">Comptes entreprises</h1>
      <p className="text-muted">Rattache uniquement des comptes vérifiés qui t’ont transmis leur référence. Aucune invitation ni facturation n’est envoyée ici.</p>
    </header>
    {orgs === null ? <p className="rounded-xl bg-accent-soft p-4">Impossible de vérifier les entreprises pour le moment.</p> : <>
      <div className="grid gap-4 sm:grid-cols-2"><BusinessOrgForm />{orgs.length > 0 && <BusinessMemberForm orgs={orgs} />}</div>
      <h2 className="text-xl font-bold">Entreprises rattachées</h2>
      {orgs.length ? <ul className="grid gap-2">{orgs.map((o) => <li key={o.id} className="flex flex-wrap justify-between gap-2 rounded-xl bg-raised p-3"><strong>{o.name}</strong><span>{o.members} accès</span></li>)}</ul> : <p>Aucune entreprise créée.</p>}
      {orgs.length === 100 && <p className="text-sm text-muted">Les 100 premières entreprises sont affichées.</p>}
    </>}
  </main>;
}
