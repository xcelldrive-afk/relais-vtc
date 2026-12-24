import type {Metadata} from "next";
import {connection} from "next/server";
import {notFound} from "next/navigation";
import Link from "next/link";
import {formatEuros} from "@relais/shared";
import {adminIdOrNotFound} from "@/lib/admin-guard";
import {isDriverPilot} from "@/lib/pilot-config";
import {isPilotCheckoutEnabled} from "@/lib/payments/pilot-checkout";
import {paymentLabel,type PaymentStatus} from "@/lib/payments/required-payment";
import {adminPayments,parsePaymentView,parsePaymentPage,parsePaymentRef,PAYMENT_PAGE_SIZE,type PaymentView} from "@/lib/payments/admin-payments";
import {adminCommissionPreview,adminCommissionPreviews,type CommissionPreview} from "@/lib/payments/commission-preview";
import {BookingReferenceSearch} from "@/components/booking-reference-search";
import {STATUS_LABELS} from "@/lib/booking-labels";
import {evidenceLabels,paymentEvidence,verifyCommissionRead} from "@/lib/payments/reconciliation";

export const metadata:Metadata={title:"Règlements de test · Administration",robots:{index:false,follow:false}};
const views:Record<PaymentView,string>={all:"Tous",waiting:"En attente",attention:"Anomalies",paid:"Réglés"};
const when=(d:Date)=>new Intl.DateTimeFormat("fr-FR",{timeZone:"Europe/Paris",dateStyle:"short",timeStyle:"short"}).format(d);
function href(view:PaymentView,page=1,ref:string|null=null){const q=new URLSearchParams({vue:view});if(page>1)q.set("page",String(page));if(ref)q.set("reference",ref);return "/admin/paiements?"+q.toString();}
function Badge({state}:{state:PaymentStatus}){const alert=["review_required","expired","failed","unavailable"].includes(state);return <span className={`w-fit rounded-full px-3 py-1 text-xs font-bold ${alert?"bg-accent-soft text-ink":"bg-brand-soft text-brand"}`}>{paymentLabel(state)||"Hors périmètre"}</span>;}
const registerLabels:Record<CommissionPreview["state"],string>={
 recorded:"Registre de test concordant",estimated:"Répartition estimée avant clôture",
 review:"Registre à vérifier",unverified:"Registre non vérifié",unavailable:"Contrôle du registre indisponible"
};
function RegisterStatus({split}:{split:CommissionPreview}){
 const warning=split.state==="review"||split.state==="unavailable";
 return <p className={`rounded-xl p-3 text-sm font-semibold ${warning?"bg-accent-soft text-ink":"bg-brand-soft text-brand"}`}>{registerLabels[split.state]}{split.state==="recorded"&&" · Aucun virement réel."}</p>;
}
function SplitCard({split}:{split:CommissionPreview}){
 const valid=split.state==="estimated"||split.state==="recorded";
 return <section aria-label="Répartition simulée" className="grid gap-3 rounded-2xl border border-line bg-raised p-5">
  <div><p className="text-xs font-bold uppercase tracking-widest text-brand">Commissions · Test</p><h2 className="font-display text-xl font-bold">Répartition simulée</h2></div>
  {valid?<><p className="text-sm text-muted">{split.state==="recorded"?"Course terminée : concordance avec le registre de test.":"Règlement de test validé : estimation avant clôture."} Les frais de carte sont ceux du modèle de simulation, pas une facture Stripe.</p>
  <div className="grid gap-2 rounded-xl bg-brand-soft p-4 text-brand"><span className="text-sm font-semibold">Net chauffeur exécutant</span><strong className="font-display text-3xl tabular-nums">{formatEuros(split.driverCents)}</strong></div>
  <dl className="grid gap-2 text-sm">{[["Montant TTC",split.totalCents],["Commission référent · "+split.commissionBp/100+" %",split.sharerCents],["Plateforme · "+split.platformBp/100+" %",split.platformCents],["Frais de carte simulés",split.stripeCents]].map(([label,cents])=><div key={label} className="flex flex-wrap justify-between gap-2 border-b border-line py-2"><dt>{label}</dt><dd className="font-bold tabular-nums">{formatEuros(Number(cents))}</dd></div>)}</dl></>:<p role="status" className="rounded-xl bg-sunken p-3 text-sm">{split.state==="unverified"?"Aucune répartition avant un règlement de test validé.":split.state==="review"?"Dossier incohérent : répartition à vérifier avant toute suite.":"Répartition indisponible."}</p>}
  <p className="text-xs font-semibold text-muted">Aucun virement ni transfert Stripe. Aucun montant réellement versé.</p>
 </section>;
}
export default async function AdminPaymentsPage({searchParams}:{searchParams:Promise<{vue?:string;page?:string;reference?:string}>}){
 await connection();if(!isDriverPilot(process.env))notFound();
 const id=await adminIdOrNotFound();const params=await searchParams;
 const view=parsePaymentView(params.vue),page=parsePaymentPage(params.page),ref=parsePaymentRef(params.reference);
 const invalidRef=params.reference!==undefined&&!ref;
 const data=invalidRef?null:await adminPayments(id,view,page,ref).catch(()=>null);
 const item=ref?data?.items.find(i=>i.reference===ref):null;
 const paidItems=data?.items.filter(i=>i.state==="paid")??[];
 const eligible=paidItems.filter(i=>paymentEvidence(i).canReadSplit);
 let split:CommissionPreview|null=null;
 if(ref&&item){
  split=item.state==="paid"
   ? verifyCommissionRead(item,paymentEvidence(item).canReadSplit?await adminCommissionPreview(id,ref).catch(()=>({state:"unavailable"} as const)):{state:"review"})
   : {state:"unverified"};
 }
 const readings=!ref&&eligible.length?await adminCommissionPreviews(id,eligible.map(i=>i.reference)).catch(()=>({} as Record<string,CommissionPreview>)):{};
 const checked=Object.fromEntries(paidItems.map(i=>[i.reference,
   ref&&split?split:verifyCommissionRead(i,readings[i.reference]??{state:"unavailable"})
 ]));
 const checks=Object.values(checked);
 const maxPage=data?Math.max(1,Math.ceil(data.matched/PAYMENT_PAGE_SIZE)):1;
 return <main className="mx-auto grid w-full max-w-5xl gap-5 px-5 py-8">
  <Link href="/admin" className="inline-flex min-h-11 items-center font-semibold text-brand underline">← Administration</Link>
  <header className="relais-reveal grid gap-3 rounded-3xl bg-ink px-5 py-6 text-surface sm:p-8">
   <p className="text-xs font-bold uppercase tracking-widest text-brand-soft">Pilotage · Préproduction</p>
   <h1 className="font-display text-3xl font-bold sm:text-4xl">Règlements de test</h1>
   <p className="text-sm leading-relaxed opacity-90">Aucun fonds réel ni montant comptable. Suivez les tentatives et les dossiers à vérifier, sans modifier les paiements.</p>
   <div className="flex flex-wrap gap-2 text-xs font-semibold"><span className="rounded-full bg-white/10 px-3 py-2">{isPilotCheckoutEnabled(process.env)?"Configuration Stripe de test présente":"Paiement Stripe désactivé"}</span>{data&&<span className="rounded-full bg-white/10 px-3 py-2">{data.policyEnabled?"Règlement requis pour les réservations éligibles":"Obligation de paiement désactivée"}</span>}</div>
  </header>
  <BookingReferenceSearch action="/admin/paiements" value={ref??""} error={invalidRef?"Saisissez une référence au format RV-2612-000042.":undefined}/>
  {ref&&<Link href="/admin/paiements" className="inline-flex min-h-11 items-center font-semibold text-brand underline">Effacer la recherche : {ref}</Link>}
  {!data?<p role="alert" className="rounded-2xl bg-accent-soft p-4">{invalidRef?"Référence invalide.":"Règlements indisponibles. Vérifiez la configuration et la migration du pilote."}</p>:<>
   <section aria-label="Montant des dossiers réglés" className="grid gap-1 rounded-2xl border border-line bg-raised p-5"><p className="text-sm font-semibold text-muted">Montant TTC marqué validé · TEST</p><strong className="font-display text-3xl tabular-nums text-brand">{formatEuros(data.validatedCents)}</strong><p className="text-xs text-muted">Tous les dossiers du pilote, indépendamment de la recherche et du filtre. Une seule validation selon l’état enregistré par dossier, hors anomalies de paiement ; ne constitue pas un rapprochement du registre.</p></section>
   <nav aria-label="État des règlements" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
    {(Object.keys(views) as PaymentView[]).map(key=><Link key={key} href={href(key,1,ref)} aria-current={key===view?"page":undefined} className={`grid min-h-20 content-center gap-1 rounded-2xl border px-3 py-2 ${key===view?"border-brand bg-brand-soft text-brand":"border-line bg-raised"}`}><span className="text-sm font-semibold">{views[key]}</span><strong className="font-display text-2xl tabular-nums">{data.counts[key]}</strong></Link>)}
   </nav>
   {!!checks.length&&<section aria-label="Contrôle du registre de test" className="grid gap-3 rounded-2xl border border-line bg-raised p-4 sm:p-5">
    <h2 className="font-display text-xl font-bold">Contrôle du registre de test</h2>
    <p className="text-sm text-muted">Page affichée : {checks.length} dossier(s) marqué(s) réglé(s). Vérification de la répartition et du registre local ; ni rapprochement bancaire ni paiement réel.</p>
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{(["recorded","estimated","review","unavailable"] as const).map(v=><div key={v} className="rounded-xl bg-sunken p-3"><strong className="block font-display text-2xl tabular-nums">{checks.filter(c=>c.state===v).length}</strong><span className="text-xs font-semibold">{registerLabels[v]}</span></div>)}</div>
   </section>}
   {split&&<SplitCard split={split}/>}
   <section aria-label="Dossiers et tentatives" className="grid gap-3"><h2 className="font-display text-xl font-bold">{data.matched} dossier{data.matched!==1?"s":""} · {ref??views[view]}</h2>
    {!data.items.length?<p className="rounded-2xl border border-line bg-raised p-5 text-muted">Aucun dossier correspondant.</p>:<ul className="grid gap-3">{data.items.map(item=><li key={item.reference} className="grid gap-3 rounded-2xl border border-line bg-raised p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2"><div><strong className="font-display text-lg">{item.reference}</strong><p className="text-xs text-muted">Départ {when(item.pickupAt)} · Course {STATUS_LABELS[item.bookingStatus]??"à vérifier"}</p></div><Badge state={item.state}/></div>
      <p className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-sunken p-3 text-sm"><span>Prix du dossier TTC</span><strong className="tabular-nums">{item.priceCents===null?"Non fixé":formatEuros(item.priceCents)}</strong></p>
      {paymentEvidence(item).issues.length>0&&<ul className="grid gap-1 rounded-xl bg-accent-soft p-3 text-sm">{paymentEvidence(item).issues.map(issue=><li key={issue}>{evidenceLabels[issue]}</li>)}</ul>}
      {checked[item.reference]&&<RegisterStatus split={checked[item.reference]}/>}
      {item.attempts.length?<ol className="grid gap-2 border-l-2 border-line pl-3">{item.attempts.map(a=><li key={a.number} className="grid grid-cols-1 gap-1 rounded-xl border border-line p-3 sm:grid-cols-[1fr_auto]"><div><p className="font-semibold">Tentative {a.number} · {formatEuros(a.cents)}</p><p className="text-xs text-muted">{when(a.createdAt)} · Échéance {when(a.expiresAt)}</p>{a.paidAt&&<p className="text-xs text-muted">Événement enregistré : {when(a.paidAt)}</p>}</div><div className="grid justify-items-start gap-1 sm:justify-items-end"><Badge state={a.state}/>{a.localExpired&&<p className="max-w-48 text-xs text-muted">Échéance locale dépassée, clôture Stripe non confirmée.</p>}</div></li>)}</ol>:<p className="text-sm text-muted">Aucune tentative enregistrée.</p>}
      {!ref&&<Link href={href("all",1,item.reference)} className="inline-flex min-h-11 items-center text-sm font-semibold text-brand underline">Ouvrir le contrôle du dossier</Link>}
      <Link href={"/admin/reservations?reference="+encodeURIComponent(item.reference)} className="inline-flex min-h-11 items-center text-sm font-semibold text-brand underline">Voir la réservation</Link>
    </li>)}</ul>}
   </section>
   {(page>1||page<maxPage)&&<nav aria-label="Pagination" className="flex flex-wrap items-center justify-between gap-2">{page>1?<Link href={href(view,page-1,ref)} className="min-h-11 content-center text-brand underline">Précédente</Link>:<span/>}<span className="text-sm text-muted">Page {page} / {maxPage}</span>{page<maxPage&&<Link href={href(view,page+1,ref)} className="min-h-11 content-center text-brand underline">Suivante</Link>}</nav>}
  </>}
 </main>;
}
