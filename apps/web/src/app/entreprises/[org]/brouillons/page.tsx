import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { withUser } from "@/lib/db";
import { isDriverPilot } from "@/lib/pilot-config";
import { DraftForm, QuoteResponseForm, ReviewForm } from "./form";
import { businessDraftViews, paginateBusinessDrafts, parseBusinessDraftView, parseBusinessDraftPage, type BusinessDraftView } from "./workflow";

export const metadata: Metadata = { title: "Brouillons de réservation", robots: { index: false, follow: false } };
const memberSchema = z.array(z.object({ name: z.string(), role: z.enum(["manager", "booker"]) })).max(1);
const centerSchema = z.object({ id: z.uuid(), code: z.string(), label: z.string() });
const draftSchema = z.object({
  id: z.uuid(), center_id: z.uuid(), code: z.string(), date: z.string(), pickup: z.string(),
  dropoff: z.string(), passengers: z.number().int().min(1).max(8), archived: z.boolean(), past: z.boolean(),
  approval_state: z.enum(["draft","submitted","needs_changes","approved"]), review_version: z.uuid(), review_note: z.string().nullable(),
  ops_sent: z.boolean(), ops_seen: z.boolean(),
  quote_amount: z.number().int().min(1).max(10000000).nullable(), quote_expires: z.string().nullable(), quote_expired: z.boolean().nullable(), quote_response: z.enum(["proceed","decline"]).nullable(),
});

export default async function BusinessDraftsPage({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ vue?: string | string[]; page?: string | string[] }> }) {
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
      to_char(d.pickup_at_paris,'YYYY-MM-DD"T"HH24:MI') AS date,d.pickup,d.dropoff,d.passengers,
      d.pickup_at_paris <= (now() AT TIME ZONE 'Europe/Paris') AS past, d.approval_state, d.review_version, d.review_note, d.ops_sent_at IS NOT NULL AS ops_sent, d.ops_seen_at IS NOT NULL AS ops_seen,
      q.amount_cents AS quote_amount,q.expires AS quote_expires,q.expired AS quote_expired,r.response AS quote_response
      FROM app.business_ride_drafts d JOIN app.business_cost_centers c ON c.org_id=d.org_id AND c.id=d.center_id
      LEFT JOIN LATERAL app.business_visible_quote(d.org_id,d.id) q ON true
      LEFT JOIN app.business_quote_responses r ON r.org_id=d.org_id AND r.ride_id=d.id
      WHERE d.org_id=${org}::uuid ORDER BY (d.pickup_at_paris <= (now() AT TIME ZONE 'Europe/Paris')),
      (d.approval_state='submitted') DESC, d.updated_at DESC,d.id LIMIT 501`,
  ]).then(([members, centers, drafts]) => ({
    member: memberSchema.parse(members)[0],
    centers: z.array(centerSchema).parse(centers),
    drafts: z.array(draftSchema).max(501).parse(drafts),
  })).catch(() => null);

  const back = <Link href="/entreprises" className="inline-flex min-h-11 w-fit items-center text-sm font-bold text-brand hover:underline">← Mes entreprises</Link>;
  if (!data) return <main className="mx-auto grid max-w-2xl gap-4 px-5 py-8">
    {back}<h1 className="text-2xl font-bold">Brouillons de réservation</h1>
    <p role="status">Impossible de charger cet espace pour le moment.</p>
  </main>;
  if (!data.member) notFound();
  const query = await searchParams;
  const view = parseBusinessDraftView(query.vue);
  const overview = paginateBusinessDrafts(data.drafts.slice(0,500),data.member.role,view,parseBusinessDraftPage(query.page));
  const href = (v:BusinessDraftView,page=1) => `/entreprises/${org}/brouillons?vue=${v}&page=${page}`;
  return <main className="mx-auto grid w-full max-w-3xl gap-5 px-5 py-8">
    {back}
    <header className="relais-reveal grid gap-3 rounded-3xl bg-ink px-5 py-6 text-surface sm:p-8">
      <p className="break-words text-xs font-bold tracking-widest uppercase text-brand-soft">Pilote · {data.member.name}</p>
      <h1 className="font-display text-3xl font-bold sm:text-4xl">Déplacements de l’entreprise</h1>
      <p className="text-sm leading-relaxed opacity-90">Prépare, valide en interne et suis les demandes transmises. Aucun de ces états ne confirme une réservation, un chauffeur ou un paiement.</p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {(["action","waiting","history"] as const).map(v=><div key={v} className="rounded-xl bg-white/10 p-3">
          <strong className="block font-display text-2xl tabular-nums">{overview.counts[v]}</strong>
          <span className="text-xs font-semibold">{businessDraftViews[v]}</span>
        </div>)}
      </div>
    </header>
    <details className="rounded-2xl border border-line bg-raised p-4">
      <summary className="min-h-11 cursor-pointer content-center font-display text-xl font-bold text-brand">Nouveau brouillon</summary>
      <div className="mt-3 grid gap-3">
      {data.centers.length ? <DraftForm org={org} centers={data.centers} /> : <p>
        Un centre de coûts actif est nécessaire. <Link className="font-bold text-brand underline"
          href={`/entreprises/${org}/centres-de-couts`}>Ouvrir les centres de coûts</Link>.
      </p>}
      </div>
    </details>
    <section className="grid gap-3 rounded-2xl border border-line bg-raised p-4 sm:p-5">
      <h2 className="text-xl font-bold">{data.member.role === "manager" ? "Brouillons de l’entreprise" : "Mes brouillons"}</h2>
      {data.drafts.length > 500 && <p role="status" className="rounded-xl bg-accent-soft p-3 text-sm">Plus de 500 demandes visibles. Les compteurs et filtres couvrent les 500 chargées (départs futurs prioritaires).</p>}
      {data.member.role==="booker"&&<p className="text-sm text-muted">Les devis et leurs réponses sont visibles uniquement par les référents.</p>}
      <nav aria-label="Filtres des déplacements" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {(Object.keys(businessDraftViews) as BusinessDraftView[]).map(v=><Link key={v} href={href(v)} aria-current={view===v?"page":undefined} className={`flex min-h-12 flex-wrap items-center justify-between gap-2 rounded-xl border p-3 text-sm font-bold motion-safe:transition-colors ${view===v?"border-brand bg-brand text-brand-ink":"border-line bg-surface hover:border-brand"}`}>
          <span>{businessDraftViews[v]}</span><span className="tabular-nums">{overview.counts[v]}</span>
        </Link>)}
      </nav>
      {!overview.items.length ? <p role="status">Aucune demande dans cette vue.</p> : <ul className="grid gap-3">
        {overview.items.map(({row:d,workflow:w}) => <li key={d.id} className="grid min-w-0 gap-3 rounded-2xl border border-line bg-sunken p-3 sm:p-4">
          <div className="flex flex-wrap items-center gap-2">
            <p className="rounded-full bg-brand-soft px-3 py-1 text-sm font-bold text-brand">{w.label}</p>
            {d.past&&<span className="rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold">Départ prévu passé</span>}
            {d.archived&&<span className="rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold">Centre archivé</span>}
          </div>
          <p className="break-words font-bold">{d.pickup} → {d.dropoff}</p>
          <p className="break-words text-sm text-muted">{d.date.slice(0, 10).split("-").reverse().join("/")} à {d.date.slice(11)} (Paris) · {d.passengers} passager{d.passengers > 1 ? "s" : ""} · {d.code}{d.archived ? " (archivé)" : ""}</p>
          {d.quote_amount !== null && d.quote_expires && d.quote_expired !== null && d.ops_sent && <div className="rounded-lg border border-line bg-raised p-3 text-sm">
            <p className="font-bold">{d.quote_expired ? "Devis expiré" : "Devis proposé"} · {new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(d.quote_amount/100)} TTC</p>
            <p className="text-muted">Échéance : {d.quote_expires.slice(0,10).split("-").reverse().join("/")} à {d.quote_expires.slice(11)} (Paris).</p>
            {d.quote_response && <p className="mt-2 font-bold">{d.quote_response === "proceed" ? "Poursuite demandée à Relais VTC" : "Devis décliné"}</p>}
            {w.respond && <QuoteResponseForm org={org} id={d.id} />}
          </div>}
          {d.review_note !== null && <p className="break-words text-sm"><strong>À corriger :</strong> {d.review_note}</p>}
          {d.approval_state === "approved" && <p className="text-sm text-muted">Trajet non réservé. Aucun chauffeur ni paiement engagé.</p>}
          {w.send &&
            <ReviewForm key={d.review_version + "send"} org={org} id={d.id} version={d.review_version} transition="send" />}
          {data.centers.length > 0 && w.edit && <details>
            <summary className="mb-3 min-h-11 cursor-pointer content-center text-sm font-bold text-brand">Modifier ce brouillon</summary>
            <DraftForm org={org} centers={data.centers} draft={d} />
          </details>}
          {w.submit &&
            <ReviewForm key={d.review_version + "submit"} org={org} id={d.id} version={d.review_version} transition="submit" />}
          {w.returnForChanges && <div className="grid gap-3">
            {w.approve && <ReviewForm key={d.review_version + "approve"} org={org} id={d.id} version={d.review_version} transition="approve" />}
            <details>
              <summary className="mb-3 min-h-11 cursor-pointer content-center text-sm font-bold text-brand">Demander une correction</summary>
              <ReviewForm key={d.review_version + "return"} org={org} id={d.id} version={d.review_version} transition="return" />
            </details>
          </div>}
        </li>)}
      </ul>}
      {overview.maxPage>1&&<nav aria-label="Pagination des déplacements" className="flex flex-wrap items-center justify-between gap-2">
        {overview.page>1?<Link href={href(view,overview.page-1)} className="min-h-11 content-center font-bold text-brand underline">Précédente</Link>:<span/>}
        <span className="text-sm text-muted">Page {overview.page} sur {overview.maxPage}</span>
        {overview.page<overview.maxPage&&<Link href={href(view,overview.page+1)} className="min-h-11 content-center font-bold text-brand underline">Suivante</Link>}
      </nav>}
    </section>
  </main>;
}
