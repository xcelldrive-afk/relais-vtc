import { Back, RouteLine, Tabs } from "@/components/ui";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { withUser } from "@/lib/db";
import { hasFullApp } from "@/lib/pilot-config";
import { OrgTabs } from "../../org-tabs";
import { DraftForm, QuoteResponseForm, ReviewForm, TravellerForm } from "./form";
import { businessDraftViews, paginateBusinessDrafts, parseBusinessDraftView, parseBusinessDraftPage, prepareBusinessRepeat, type BusinessDraftView } from "./workflow";

export const metadata: Metadata = { title: "Brouillons de réservation", robots: { index: false, follow: false } };
const memberSchema = z.array(z.object({ name: z.string(), role: z.enum(["manager", "booker"]) })).max(1);
const centerSchema = z.object({ id: z.uuid(), code: z.string(), label: z.string() });
const draftSchema = z.object({
  id: z.uuid(), center_id: z.uuid(), code: z.string(), date: z.string(), pickup: z.string(),
  dropoff: z.string(), passengers: z.number().int().min(1).max(8), archived: z.boolean(), past: z.boolean(),
  approval_state: z.enum(["draft","submitted","needs_changes","approved"]), review_version: z.uuid(), review_note: z.string().nullable(),
  ops_sent: z.boolean(), ops_seen: z.boolean(),
  quote_amount: z.number().int().min(1).max(10000000).nullable(), quote_expires: z.string().nullable(), quote_expired: z.boolean().nullable(), quote_response: z.enum(["proceed","decline"]).nullable(),
  traveller_name: z.string().nullable(), traveller_phone: z.string().nullable(),
  booking_reference: z.string().nullable(), booking_status: z.string().nullable(), driver_company: z.string().nullable(), tracking_token: z.string().nullable(),
});

export default async function BusinessDraftsPage({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ vue?: string | string[]; page?: string | string[]; repeter?: string | string[]; sens?: string | string[] }> }) {
  await connection();
  if (!hasFullApp(process.env)) notFound();
  const user = await getCurrentUser();
  if (!user) redirect("/connexion?espace=entreprise");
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
      q.amount_cents AS quote_amount,q.expires AS quote_expires,q.expired AS quote_expired,r.response AS quote_response,
      d.traveller_name,d.traveller_phone,b.reference AS booking_reference,b.status AS booking_status,b.driver_company,b.tracking_token
      FROM app.business_ride_drafts d JOIN app.business_cost_centers c ON c.org_id=d.org_id AND c.id=d.center_id
      LEFT JOIN LATERAL app.business_visible_quote(d.org_id,d.id) q ON true
      LEFT JOIN app.business_quote_responses r ON r.org_id=d.org_id AND r.ride_id=d.id
      LEFT JOIN app.business_ride_bookings(${org}::uuid) b ON b.ride_id=d.id
      WHERE d.org_id=${org}::uuid ORDER BY (d.pickup_at_paris <= (now() AT TIME ZONE 'Europe/Paris')),
      (d.approval_state='submitted') DESC, d.updated_at DESC,d.id LIMIT 501`,
  ]).then(([members, centers, drafts]) => ({
    member: memberSchema.parse(members)[0],
    centers: z.array(centerSchema).parse(centers),
    drafts: z.array(draftSchema).max(501).parse(drafts),
  })).catch(() => null);

  const back = <Back href="/entreprises">Mes entreprises</Back>;
  if (!data) return <main className="mx-auto grid max-w-2xl gap-4 px-5 py-8">
    {back}<h1 className="text-2xl font-bold">Brouillons de réservation</h1>
    <p role="status">Impossible de charger cet espace pour le moment.</p>
  </main>;
  if (!data.member) notFound();
  const query = await searchParams;
  const view = parseBusinessDraftView(query.vue);
  const overview = paginateBusinessDrafts(data.drafts.slice(0,500),data.member.role,view,parseBusinessDraftPage(query.page));
  const href = (v:BusinessDraftView,page=1) => `/entreprises/${org}/brouillons?vue=${v}&page=${page}`;
  // Aucune lecture supplémentaire : seulement les déplacements déjà visibles pour ce membre.
  const template = prepareBusinessRepeat(data.drafts.slice(0,500),data.centers,query.repeter,query.sens);
  const repeatHref = (id:string,sens:"aller"|"retour") => `${href(view,overview.page)}&repeter=${encodeURIComponent(id)}&sens=${sens}#nouveau-deplacement`;
  return <main className="mx-auto grid w-full max-w-3xl gap-5 px-5 py-8">
    {back}
    <header className="grid min-w-0 gap-2">
      <h1 className="break-words text-[2rem] leading-[1.1] sm:text-[2.5rem]">{data.member.name}</h1>
      <p className="max-w-prose text-muted">Préparez vos déplacements, validez-les en interne, puis suivez les courses. Une course est réservée quand sa référence s’affiche ici.</p>
  </header>
    <OrgTabs org={org} manager={data.member.role === "manager"} current="brouillons" />
    {query.repeter !== undefined && !template && <p role="status" className="rounded-xl bg-accent-soft p-3 text-sm">Ce trajet n’est pas disponible dans votre historique.</p>}
    <details id="nouveau-deplacement" open={template ? true : undefined} className="scroll-mt-24 rounded-2xl border border-line bg-raised p-4">
      <summary className="min-h-11 cursor-pointer content-center font-display text-xl font-bold text-brand">Nouveau déplacement</summary>
      <div className="mt-3 grid gap-3">
      {template && <div className="grid gap-2 rounded-xl bg-brand-soft p-3 text-sm">
        <p><strong>{query.sens==="retour" ? "Retour préparé" : "Trajet repris"}</strong> · Vérifiez les adresses, le nombre de passagers et le centre. Choisissez un nouveau départ. Un nouveau devis et une validation seront nécessaires ; aucune course n’est réservée.</p>
        <Link href={href(view,overview.page)+"#nouveau-deplacement"} className="min-h-11 w-fit content-center font-bold text-brand underline">Repartir d’un formulaire vide</Link>
      </div>}
      {data.centers.length ? <DraftForm key={template ? `${query.repeter}:${query.sens}` : "new"} org={org} centers={data.centers} template={template ?? undefined} /> : <p>
        Un centre de coûts actif est nécessaire. <Link className="font-bold text-brand underline"
          href={`/entreprises/${org}/centres-de-couts`}>Ouvrir les centres de coûts</Link>.
      </p>}
      </div>
    </details>
    <section aria-label={data.member.role === "manager" ? "Déplacements de l’entreprise" : "Mes déplacements"} className="grid min-w-0 gap-4">
      {data.drafts.length > 500 && <p role="status" className="rounded-xl bg-accent-soft p-3 text-sm">Plus de 500 demandes visibles. Les compteurs et filtres couvrent les 500 chargées (départs futurs prioritaires).</p>}
      {data.member.role==="booker"&&<p className="text-sm text-muted">Les devis et leurs réponses sont visibles uniquement par les référents.</p>}
      <Tabs label="Filtres des déplacements" items={(Object.keys(businessDraftViews) as BusinessDraftView[]).map(v=>({href:href(v),name:businessDraftViews[v],count:overview.counts[v],active:v===view}))}/>
      {!overview.items.length ? <p role="status">Aucune demande dans cette vue.</p> : <ul className="grid gap-3">
        {overview.items.map(({row:d,workflow:w}) => <li key={d.id} className="grid min-w-0 gap-3 rounded-2xl border border-line bg-raised p-4 sm:p-5">
          <div className="flex flex-wrap items-center gap-2">
            <p className="rounded-full bg-brand-soft px-3 py-1 text-sm font-bold text-brand">{w.label}</p>
            {d.past&&!d.booking_status&&<span className="rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold">Départ prévu passé</span>}
            {d.archived&&<span className="rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold">Centre archivé</span>}
          </div>
          <RouteLine from={d.pickup} to={d.dropoff} />
          <p className="break-words text-sm text-muted">{d.date.slice(0, 10).split("-").reverse().join("/")} à {d.date.slice(11)} (Paris) · {d.passengers} passager{d.passengers > 1 ? "s" : ""} · {d.code}{d.archived ? " (archivé)" : ""}</p>
          {d.quote_amount !== null && d.quote_expires && d.quote_expired !== null && d.ops_sent && <div className="border-t border-hairline pt-3 text-sm">
            <p className="font-bold">{d.booking_status ? "Prix convenu" : d.quote_expired ? "Devis expiré" : "Devis proposé"} · {new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(d.quote_amount/100)} TTC</p>
            {!d.booking_status && <p className="text-muted">Échéance : {d.quote_expires.slice(0,10).split("-").reverse().join("/")} à {d.quote_expires.slice(11)} (Paris).</p>}
            {d.quote_response && !d.booking_status && <p className="mt-2 font-bold">{d.quote_response === "proceed" ? "Poursuite demandée à Relais VTC" : "Devis décliné"}</p>}
            {w.respond && <QuoteResponseForm org={org} id={d.id} />}
          </div>}
          {d.review_note !== null && <p className="break-words text-sm"><strong>À corriger :</strong> {d.review_note}</p>}
          {d.booking_status ? <div className="grid gap-1 border-t border-hairline pt-3 text-sm">
            <p className="font-semibold">Course {d.booking_reference}</p>
            <p className="text-muted">{d.driver_company ? `Chauffeur : ${d.driver_company}` : ["completed","cancelled","no_show"].includes(d.booking_status) ? "Course close" : "Chauffeur en cours d’attribution"}</p>
            {d.tracking_token && <Link href={`/suivi/${d.tracking_token}`} className="min-h-11 content-center font-semibold text-brand underline">Suivre la course</Link>}
            {d.booking_status==="completed" && data.centers.length>0 && <div className="flex flex-wrap gap-3">
              <Link href={repeatHref(d.id,"aller")} className="min-h-11 content-center font-bold text-brand underline">Reprendre ce trajet</Link>
              <Link href={repeatHref(d.id,"retour")} className="min-h-11 content-center font-bold text-brand underline">Préparer le retour</Link>
            </div>}
          </div> : d.approval_state === "approved" && <p className="text-sm text-muted">Trajet pas encore réservé.</p>}
          {(!d.past || !!d.booking_status) && (!d.booking_status || ["confirmed","accepted"].includes(d.booking_status)) && d.quote_response !== "decline" && <details open={d.quote_response === "proceed" && !d.traveller_name}>
            <summary className="min-h-11 cursor-pointer content-center text-sm font-bold text-brand">{d.traveller_name ? `Voyageur : ${d.traveller_name}` : "Indiquer le voyageur"}</summary>
            <div className="mt-2"><TravellerForm org={org} id={d.id} name={d.traveller_name} phone={d.traveller_phone} /></div>
          </details>}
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
