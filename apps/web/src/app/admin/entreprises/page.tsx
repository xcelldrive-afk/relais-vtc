import { Back, group } from "@/components/ui";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { z } from "zod";
import { adminIdOrNotFound } from "@/lib/admin-guard";
import { withUser } from "@/lib/db";
import { hasFullApp } from "@/lib/pilot-config";
import { listAccessRequests } from "@/lib/business-access";
import { BusinessMemberForm, BusinessOrgForm, DecideForm } from "./forms";

export const metadata: Metadata = { title: "Comptes entreprises", robots: { index: false, follow: false } };
const schema = z.array(z.object({ id: z.uuid(), name: z.string(), members: z.number().int().nonnegative() })).max(100);

const when = (d: Date) => new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).format(d);

async function listOrgs(adminId: string) {
  try {
    const [rows] = await withUser(adminId, (sql) => [sql`SELECT app.admin_business_orgs() AS data`]);
    return schema.parse(rows[0]?.data);
  } catch { return null; }
}

export default async function BusinessAdminPage() {
  await connection();
  if (!hasFullApp(process.env)) notFound();
  const id = await adminIdOrNotFound();
  const [orgs, requests] = await Promise.all([listOrgs(id), listAccessRequests(id).catch((e: unknown) => { console.error("[entreprises] demandes", (e as Error).name); return null; })]);
  return <main className="mx-auto grid w-full max-w-3xl grid-cols-1 gap-8 px-5 py-8">
    <Back href="/admin">Administration</Back>
    <header className="grid gap-2">
      <h1 className="break-words text-[2rem] leading-[1.1] sm:text-[2.5rem]">Comptes entreprises</h1>
      <p className="text-muted">Vérifie chaque société avant d’ouvrir son accès. Aucun e-mail n’est envoyé : la personne voit ta réponse dans son espace.</p>
    </header>
    <section aria-labelledby="demandes" className="grid gap-4">
      <h2 id="demandes" className="text-xl">Demandes à vérifier</h2>
      {requests === null ? <p className="rounded-xl bg-accent-soft p-4">Impossible de lire les demandes pour le moment.</p> : requests.length === 0 ? <p className="text-muted">Aucune demande en attente.</p> :
        <ul className="grid gap-4">{requests.map((r) => <li key={r.userId + r.version} className="grid min-w-0 grid-cols-1 gap-4 rounded-2xl border border-line bg-raised p-4 sm:p-6">
          <div className="grid gap-1">
            <h3 className="break-words text-lg">{r.company}</h3>
            <p className="text-sm text-muted">Reçue le {when(r.requestedAt)}</p>
          </div>
          <dl className="grid gap-x-8 gap-y-3 sm:grid-cols-2">
            <div><dt className="text-sm text-muted">SIRET</dt><dd><a href={`https://annuaire-entreprises.data.gouv.fr/etablissement/${r.siret}`} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center tabular-nums font-semibold text-brand underline">{r.siret}<span className="sr-only"> (annuaire officiel, nouvel onglet)</span></a></dd></div>
            <div><dt className="text-sm text-muted">Contact</dt><dd className="min-h-11 content-center break-words">{r.contactName}</dd></div>
            <div><dt className="text-sm text-muted">Téléphone</dt><dd><a href={`tel:${r.phone}`} className="inline-flex min-h-11 items-center font-semibold text-brand underline">{r.phone}</a></dd></div>
            <div><dt className="text-sm text-muted">E-mail vérifié</dt><dd className="min-h-11 content-center break-all">{r.email}</dd></div>
          </dl>
          {r.sameOrg && <p className="rounded-xl bg-accent-soft p-3 text-sm">{r.sameOrg.name} a déjà un compte : cette personne y sera rattachée.</p>}
          <DecideForm user={r.userId} version={r.version} company={r.company} sameOrg={r.sameOrg} />
        </li>)}</ul>}
    </section>
    {orgs === null ? <p className="rounded-xl bg-accent-soft p-4">Impossible de vérifier les entreprises pour le moment.</p> : <>
      <section aria-labelledby="ouvertes" className="grid gap-3">
        <h2 id="ouvertes" className="text-xl">Entreprises ouvertes</h2>
        {orgs.length ? <ul className={group}>{orgs.map((o) => <li key={o.id} className="flex min-h-14 flex-wrap items-center justify-between gap-2 px-4 py-3"><span className="min-w-0 break-words font-medium">{o.name}</span><span className="text-sm text-muted">{o.members} accès</span></li>)}</ul> : <p className="text-muted">Aucune entreprise créée.</p>}
        {orgs.length === 100 && <p className="text-sm text-muted">Les 100 premières entreprises sont affichées.</p>}
      </section>
      <details><summary className="min-h-11 cursor-pointer content-center font-semibold text-brand">Modifier un accès avec une référence</summary>
        <div className="mt-3 grid gap-4 sm:grid-cols-2"><BusinessOrgForm />{orgs.length > 0 && <BusinessMemberForm orgs={orgs} />}</div>
      </details>
    </>}
  </main>;
}
