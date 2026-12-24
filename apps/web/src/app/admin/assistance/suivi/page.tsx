import type {Metadata} from "next";
import Link from "next/link";
import {connection} from "next/server";
import {notFound} from "next/navigation";
import {formatEuros,formatParis} from "@relais/shared";
import {adminIdOrNotFound} from "@/lib/admin-guard";
import {isDriverPilot} from "@/lib/pilot-config";
import {STATUS_LABELS} from "@/lib/booking-labels";
import {assistanceViews,parseAssistanceQuery,readAssistanceOverview,type ClassifiedMission} from "@/lib/assistance-overview";
export const metadata:Metadata={title:"Suivi assistance · Relais VTC",robots:{index:false,follow:false}};
const path="/admin/assistance/suivi";
const views=Object.entries(assistanceViews) as [keyof typeof assistanceViews,string][];
const href=(v:keyof typeof assistanceViews,p=1)=>`${path}?vue=${v}&page=${p}`;
const dateText=(v:string)=>/^\d{4}-\d{2}-\d{2}$/.test(v)?v.split("-").reverse().join("/"):"À vérifier";
function MissionCard({item}:{item:ClassifiedMission}){
 const m=item.mission,warning=["review","late"].includes(item.bucket);
 return <li className="grid min-w-0 gap-3 rounded-2xl border border-line bg-raised p-4 sm:p-5">
  <header className="flex flex-wrap items-start justify-between gap-3"><div className="grid min-w-0 gap-1"><p className="break-words text-xs font-bold uppercase tracking-widest text-brand">{m.company}</p><h3 className="break-words font-display text-xl font-bold">Dossier {m.fileNumber}</h3><p className="text-sm text-muted">{m.reference}</p></div><span className={`rounded-full px-3 py-2 text-xs font-bold ${warning?"bg-accent-soft text-ink":item.bucket==="paid"?"bg-brand-soft text-brand":"bg-sunken text-muted"}`}>{assistanceViews[item.bucket]}</span></header>
  <div className="grid grid-cols-2 gap-3 rounded-xl bg-sunken p-3 text-sm"><div className="min-w-0"><p className="text-xs text-muted">Statut enregistré</p><p className="break-words font-semibold">{STATUS_LABELS[m.status]??"À vérifier"}</p><p className="mt-1 break-words text-xs">{Number.isFinite(m.pickupAt.getTime())?formatParis(m.pickupAt):"Horaire indisponible"}</p></div><div className="min-w-0"><p className="text-xs text-muted">Montant accordé</p><p className="break-words font-display text-lg font-bold tabular-nums">{m.totalCents===null?"Montant non renseigné":formatEuros(m.totalCents)}</p></div></div>
  <p className="break-words text-sm text-muted">Entreprise de conduite affichée : {m.driver??"Non renseignée par cette liste"}</p>
  {m.dueOn&&<p className="text-sm">Échéance calculée : <strong>{dateText(m.dueOn)}</strong></p>}
  {m.paidOn&&<p className="text-sm">Paiement noté le <strong>{dateText(m.paidOn)}</strong> (non rapproché)</p>}
  <p className={`rounded-xl p-3 text-sm ${warning?"bg-accent-soft":"bg-surface"}`}>{item.reason}</p>
  <Link href={`/admin/assistance#mission-${m.bookingId}`} className="inline-flex min-h-12 items-center justify-center rounded-xl border border-brand px-4 font-bold text-brand">Ouvrir le dossier dans Assistance</Link>
 </li>;
}
export default async function AssistanceOverviewPage({searchParams}:{searchParams:Promise<{vue?:string;page?:string}>}){
 await connection();if(!isDriverPilot(process.env))notFound();
 const id=await adminIdOrNotFound(),params=await searchParams,q=parseAssistanceQuery(params.vue,params.page);
 const data=await readAssistanceOverview(id,q).catch(()=>null);
 return <main className="mx-auto grid w-full max-w-4xl gap-5 px-5 py-8">
  <Link href="/admin/assistance" className="inline-flex min-h-11 w-fit items-center font-semibold text-brand underline">← Assistance</Link>
  <header className="relais-reveal grid gap-3 rounded-3xl bg-ink px-5 py-6 text-surface sm:p-8">
   <p className="text-xs font-bold uppercase tracking-widest text-brand-soft">Administration · Pilotage</p><h1 className="font-display text-3xl font-bold sm:text-4xl">Suivi des missions</h1>
   <p className="text-sm leading-relaxed opacity-90">Prépare les missions, repère les dossiers à vérifier et les échéances de règlement. Les dates de paiement sont déclaratives, aucun encaissement ni virement n’est confirmé ici.</p>
   {data&&<div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{(["review","late","due","underway"] as const).map(v=><div key={v} className="rounded-xl bg-white/10 p-3"><strong className="block font-display text-2xl tabular-nums">{data.counts[v]}</strong><span className="text-xs font-semibold">{assistanceViews[v]}</span></div>)}</div>}
  </header>
  {!data?<p role="alert" className="rounded-2xl bg-accent-soft p-4">Impossible de charger le suivi. Réessaie plus tard.</p>:<>
   <p className="text-xs text-muted">Vérifié le {dateText(data.checkedOn)} (Paris). Indicateurs limités aux 500 dernières missions selon la prise en charge prévue. {data.capped&&<strong>Limite de 500 atteinte : le suivi peut être incomplet.</strong>}</p>
   <section className="grid gap-3 rounded-2xl border border-line bg-raised p-4 sm:p-5"><h2 className="font-display text-xl font-bold">Règlements à suivre</h2><p className="text-sm text-muted">{data.unpaid.count} mission(s) terminée(s) sans paiement noté dans ce périmètre.</p><strong className="font-display text-2xl tabular-nums">{data.unpaid.knownCount?formatEuros(data.unpaid.knownCents):"—"}</strong><p className="text-xs text-muted">{data.unpaid.knownCount} montant(s) accordé(s) renseigné(s){data.unpaid.knownCount<data.unpaid.count?" · total partiel":""}. Il ne s’agit pas d’une créance rapprochée.</p>
   {!!data.companies.length&&<details className="rounded-xl border border-line"><summary className="min-h-12 cursor-pointer px-3 py-3 font-semibold text-brand">Ventilation par assisteur</summary><ul className="grid gap-2 px-3 pb-3">{data.companies.map(c=><li key={c.company} className="grid gap-1 rounded-xl bg-sunken p-3 text-sm"><div className="flex flex-wrap items-baseline justify-between gap-2"><strong className="break-words">{c.company}</strong><strong className="tabular-nums">{c.knownCount?formatEuros(c.knownCents):"—"}</strong></div><p className="text-xs text-muted">{c.count} sans paiement noté · {c.late} échéance(s) passée(s){c.knownCount<c.count?" · montant partiel ou inconnu":""}</p></li>)}</ul></details>}
   </section>
   <nav aria-label="Filtres des missions" className="grid grid-cols-2 gap-2 sm:grid-cols-3">{views.map(([v,label])=><Link key={v} href={href(v)} aria-current={v===q.view?"page":undefined} className={`flex min-h-12 items-center justify-between gap-2 rounded-xl border p-3 text-sm font-semibold ${v===q.view?"border-brand bg-brand text-brand-ink":"border-line bg-raised"}`}><span>{label}</span><strong className="tabular-nums">{data.counts[v]}</strong></Link>)}</nav>
   <section className="grid gap-3"><h2 className="font-display text-xl font-bold">{assistanceViews[q.view]} · {data.matched}</h2>{data.items.length?<ul className="grid gap-3">{data.items.map(item=><MissionCard key={item.mission.bookingId} item={item}/>)}</ul>:<p className="rounded-2xl border border-line bg-raised p-5 text-sm">Aucune mission dans ce filtre du périmètre affiché.</p>}</section>
   {data.maxPage>1&&<nav aria-label="Pagination" className="flex flex-wrap items-center justify-between gap-2">{data.page>1?<Link href={href(q.view,data.page-1)} className="min-h-11 content-center font-semibold text-brand underline">Précédente</Link>:<span/>}<span className="text-sm text-muted">Page {data.page} sur {data.maxPage}</span>{data.page<data.maxPage&&<Link href={href(q.view,data.page+1)} className="min-h-11 content-center font-semibold text-brand underline">Suivante</Link>}</nav>}
  </>}
 </main>;
}
