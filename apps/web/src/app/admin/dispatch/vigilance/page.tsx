import { formatParis } from "@relais/shared";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { z } from "zod";
import { adminIdOrNotFound } from "@/lib/admin-guard";
import { withUser } from "@/lib/db";
import { isDriverPilot } from "@/lib/pilot-config";
import { STATUS_LABELS } from "@/lib/booking-labels";

export const metadata: Metadata = { title:"Vigilance dispatch", robots:{index:false,follow:false} };
const views = {
 all:"Tous les points", assignment_check:"Attribution à vérifier", offer_check:"Offres à contrôler",
 past_unassigned:"Départ sans attribution", progress_check:"Suivi de progression"
} as const;
type View = keyof typeof views;
const path = "/admin/dispatch/vigilance";
const count = z.number().int().nonnegative();
const countsSchema = z.object({all:count,assignment_check:count,offer_check:count,past_unassigned:count,progress_check:count})
 .refine(c=>c.all===c.assignment_check+c.offer_check+c.past_unassigned+c.progress_check);
const itemSchema = z.object({
 reference:z.string().regex(/^RV-[0-9]{4}-[0-9]{6}$/),pickup_at:z.iso.datetime({offset:true}),
 status:z.enum(["assignment_check","offer_check","past_unassigned","progress_check"]),
 booking_status:z.enum(["confirmed","accepted","en_route","arrived","on_board"]),
 network_requested:z.boolean(),expires_at:z.iso.datetime({offset:true}).nullable(),
});
const schema=z.object({counts:countsSchema,items:z.array(itemSchema).max(30),observed_at:z.iso.datetime({offset:true})});
const reasons:Record<z.infer<typeof itemSchema>["status"],string>={
 assignment_check:"L’attribution enregistrée, le statut de course ou l’acceptation d’une offre ne concordent pas. Vérifier le dossier avant toute décision.",
 offer_check:"Une offre est encore enregistrée comme ouverte alors que le départ prévu est passé ou que l’état de la course a changé.",
 past_unassigned:"Le départ prévu est passé sans chauffeur affecté enregistré. Vérifier la prise en charge ; ce n’est pas un retard confirmé.",
 progress_check:"L’heure prévue est passée et le statut enregistré reste « acceptée » ou « en route ». Vérifier la situation ; ce n’est pas un retard confirmé.",
};
const href=(view:View,page=1)=>`${path}?vue=${view}&page=${page}`;
async function readWatchlist(admin:string,view:View,page:number){
 try{
   const [rows]=await withUser(admin,sql=>[sql`SELECT app.admin_dispatch_watchlist(${view}::text,${page}::int) AS data`]);
   const result=schema.parse(rows[0]?.data);
   if(new Set(result.items.map(item=>item.reference)).size!==result.items.length ||
      result.items.some(item=>view!=="all"&&item.status!==view))return null;
   return result;
 }catch{return null;}
}

export default async function DispatchWatchlistPage({searchParams}:{searchParams:Promise<{vue?:string|string[];page?:string|string[]}>}){
 await connection();
 if(!isDriverPilot(process.env))notFound();
 const admin=await adminIdOrNotFound(),params=await searchParams;
 const view=(Object.keys(views) as View[]).find(v=>v===params.vue)??"all";
 const page=typeof params.page==="string"&&/^[1-9][0-9]{0,3}$/.test(params.page)?Number(params.page):1;
 const data=await readWatchlist(admin,view,page);
 const maxPage=data?Math.max(1,Math.min(9999,Math.ceil(data.counts[view]/30))):1;
 return <main className="mx-auto grid w-full max-w-4xl gap-5 px-5 py-8">
  <Link href="/admin/dispatch/suivi" className="inline-flex min-h-11 w-fit items-center font-semibold text-brand underline">← File du dispatch</Link>
  <header className="relais-reveal grid gap-3 rounded-3xl bg-ink px-5 py-6 text-surface sm:p-8">
   <p className="text-xs font-bold uppercase tracking-widest text-brand-soft">Administration · Pilote</p>
   <h1 className="font-display text-3xl font-bold sm:text-4xl">Vigilance dispatch</h1>
   <p className="text-sm leading-relaxed opacity-90">Les situations qui demandent un contrôle humain, y compris les départs passés qui ne figurent plus dans la file d’offres. Aucune action automatique.</p>
   {data&&<div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
     {(["assignment_check","offer_check","past_unassigned","progress_check"] as const).map(v=><div key={v} className="rounded-xl bg-white/10 p-3"><strong className="block font-display text-2xl tabular-nums">{data.counts[v]}</strong><span className="text-xs font-semibold">{views[v]}</span></div>)}
   </div>}
  </header>
  <p className="text-sm text-muted">Réservations web actives des 7 derniers jours et des 7 prochains ; une seule priorité par dossier. Un horaire prévu dépassé n’est pas un retard confirmé. Les statuts sont enregistrés, pas une géolocalisation en direct.</p>
  {!data?<p role="alert" className="rounded-xl bg-accent-soft p-4">Impossible de vérifier les points de vigilance. Réessayez plus tard ; la file du dispatch reste accessible séparément.</p>:<>
   <p className="text-xs text-muted">État contrôlé le {formatParis(new Date(data.observed_at))}.</p>
   <nav aria-label="Filtres de vigilance" className="grid grid-cols-2 gap-2 sm:grid-cols-3">
    {(Object.keys(views) as View[]).map(v=><Link key={v} href={href(v)} aria-current={v===view?"page":undefined} className={`flex min-h-12 flex-wrap items-center justify-between gap-2 rounded-xl border p-3 text-sm font-bold motion-safe:transition-colors ${view===v?"border-brand bg-brand text-brand-ink":"border-line bg-raised hover:border-brand"}`}><span>{views[v]}</span><strong className="tabular-nums">{data.counts[v]}</strong></Link>)}
   </nav>
   <section className="grid gap-3">
    <h2 className="font-display text-xl font-bold">{views[view]} · {data.counts[view]}</h2>
    {data.items.length?<ul className="grid gap-3">{data.items.map(item=><li key={item.reference} className="grid min-w-0 gap-3 rounded-2xl border border-line bg-raised p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2"><strong className="font-display text-lg tabular-nums">{item.reference}</strong><span className="rounded-full bg-accent-soft px-3 py-1 text-xs font-bold">{views[item.status]}</span></div>
      <div className="grid gap-1 text-sm"><p><span className="text-muted">Départ prévu :</span> {formatParis(new Date(item.pickup_at))}</p><p><span className="text-muted">Statut enregistré :</span> {STATUS_LABELS[item.booking_status]}</p>{item.network_requested&&<p className="font-semibold text-brand">Réseau demandé par le passager</p>}{item.expires_at&&<p><span className="text-muted">Échéance de l’offre :</span> {formatParis(new Date(item.expires_at))}</p>}</div>
      <p className="rounded-xl bg-sunken p-3 text-sm">{reasons[item.status]}</p>
      <Link href={`/admin/reservations?reference=${encodeURIComponent(item.reference)}`} className="inline-flex min-h-12 items-center justify-center rounded-xl border border-brand px-3 font-semibold text-brand">Vérifier la réservation</Link>
    </li>)}</ul>:<p className="rounded-xl border border-line bg-raised p-4">{page>maxPage?<>Page vide. <Link href={href(view)} className="font-bold text-brand underline">Revenir à la première page</Link>.</>:"Aucun dossier dans cette vue."}</p>}
   </section>
   {maxPage>1&&page<=maxPage&&<nav aria-label="Pagination" className="flex flex-wrap items-center justify-between gap-2">
    {page>1?<Link href={href(view,page-1)} className="min-h-11 content-center font-bold text-brand underline">Précédente</Link>:<span/>}
    <span className="text-sm text-muted">Page {page} sur {maxPage}</span>
    {page<maxPage&&<Link href={href(view,page+1)} className="min-h-11 content-center font-bold text-brand underline">Suivante</Link>}
   </nav>}
  </>}
 </main>;
}
