import Link from "next/link";
import type {ReactNode} from "react";
import {formatEuros} from "@relais/shared";
import {dayLabel,timeLabel,rideTitle,STATUS_LABELS} from "@/lib/booking-labels";
import {flagTight,agendaRoleLabel} from "@/lib/bookings/agenda";
import type {Dashboard} from "@/lib/dashboard";
import type {PilotBookingPage} from "@/lib/drivers/pilot-booking-page";
import {PilotBookingCard} from "./pilot-booking-card";
import type {PilotDriverPriorities} from "@/lib/drivers/pilot-priorities";
import {CountUp} from "./count-up";
import {Chevron,Icon} from "./icons";
import {LeftOpenRides} from "./left-open";
import type {LeftOpen} from "@/lib/rides/left-open";
import {OpenIssues} from "./open-issues";
import type {OpenIssue} from "@/lib/rides/issues";
import {btn,group,Notice,PageHead,RouteLine,Row,SectionHead} from "./ui";
import {canDrive} from "@/lib/rides/driving";
import {paymentBlocksDeparture,paymentLabel,type PaymentStatus} from "@/lib/payments/required-payment";

type Props={
 firstName?:string;driver:{slug:string;company_name:string;city:string|null;status:"pending"|"verified"|"suspended"};
 dash:Dashboard;offerCount:number|null;followups:number|null;bookingPage:PilotBookingPage|null;now:Date;footer:ReactNode;priorities?:PilotDriverPriorities|null;nextPayment?:PaymentStatus;leftOpen?:LeftOpen[];issues?:OpenIssue[];topOffer?:{shareId:string;netCents:number;pickupAt:Date;pickupAddress:string}|null;
};
const count=(n:number,singular:string,plural:string)=>`${n} ${n===1?singular:plural}`;
export function PilotDriverCockpit({firstName,driver,dash,offerCount,followups,bookingPage,now,footer,priorities,nextPayment,topOffer,leftOpen=[],issues=[]}:Props){
 const current=dash.nextRide,active=current&&["en_route","arrived","on_board"].includes(current.status);
 const paymentBlocked=!!current&&!active&&nextPayment!==undefined&&paymentBlocksDeparture(nextPayment);
 const drivable=!!current&&!paymentBlocked&&canDrive(current.status);
 const hasOperationalWork=priorities===null||!!priorities?.items.length||paymentBlocked;
 const today=dash.today.slice(0,4),tight=flagTight(dash.today),drafts=Math.max(0,dash.pendingRequests-dash.webRequests);
 const tasks=[
  {n:dash.webRequests,href:"/espace/courses?vue=a-traiter&filtre=web",label:count(dash.webRequests,"demande web","demandes web"),detail:"À confirmer"},
  {n:drafts,href:"/espace/courses?vue=a-traiter&filtre=brouillons",label:count(drafts,"brouillon","brouillons"),detail:"À compléter"},
  {n:dash.openQuotes,href:"/espace/courses/devis",label:count(dash.openQuotes,"devis","devis"),detail:"À préparer ou suivre"},
  {n:offerCount,href:"/espace/propositions",label:offerCount===null?"Consulter les offres":count(offerCount,"offre","offres"),detail:offerCount===null?"Lecture indisponible":offerCount===1?"Proposée par un collègue":"Proposées par des collègues"},
  {n:followups,href:"/espace/prospects",label:followups===null?"Consulter les relances":count(followups,"relance","relances"),detail:followups===null?"Lecture indisponible":"Prospects à contacter"},
 ].filter(t=>t.n===null||t.n>0);
 const incomplete=offerCount===null||followups===null;
 const onboardingFirst=!current&&bookingPage!==null&&bookingPage.kind!=="ready";
 const setup=[
  !dash.setup.tariff&&{href:"/espace/tarifs",label:"Renseigner mes tarifs"},
  !dash.setup.billing&&{href:"/espace/facturation",label:"Compléter ma facturation"},
  !dash.setup.vehicle&&{href:"/espace/facturation",label:"Ajouter mon véhicule actif et son immatriculation"},
  !dash.setup.feed&&{href:"/espace/agenda",label:"Relier mon agenda"},
 ].filter(Boolean) as {href:string;label:string}[];
 const date=new Intl.DateTimeFormat("fr-FR",{weekday:"long",day:"numeric",month:"long",timeZone:"Europe/Paris"}).format(now);
 const late=priorities?.items.length?priorities:null;
 return <main className="mx-auto grid w-full max-w-5xl min-w-0 grid-cols-1 gap-8 px-4 pb-10 pt-4 sm:px-6 sm:pt-6">
  <PageHead title={<>Bonjour{firstName?.trim()?` ${firstName.trim()}`:""}</>} lead={<span className="inline-block first-letter:uppercase">{date}</span>}
   actions={<><Link href="/espace/courses/nouvelle" className={btn.primary}><Icon name="plus"/>Nouvelle course</Link><Link href="/espace/courses/nouvelle#coller-demande" className={btn.secondary}><Icon name="paste" className="size-5 max-sm:hidden"/>Coller une demande</Link></>}/>
  {driver.status==="pending"&&<Notice>Ta fiche est en cours de vérification par XCELL. Tu peux préparer tes tarifs et ton véhicule.</Notice>}
  {driver.status==="suspended"&&<Notice>Ton compte est suspendu. Contacte XCELL pour en savoir plus.</Notice>}
  <LeftOpenRides rides={leftOpen}/>
  <OpenIssues issues={issues}/>
  {topOffer&&<Link href={`/espace/propositions/offre/${topOffer.shareId}`} className="relais-action flex min-h-16 items-center gap-4 rounded-2xl bg-accent-soft px-4 py-3 sm:px-5"><span aria-hidden="true" className="size-2.5 shrink-0 rounded-full bg-accent"/><span className="min-w-0 flex-1"><span className="block font-medium">Course proposée par un collègue</span><span className="block break-words text-sm text-muted">{dayLabel(topOffer.pickupAt,now)} à {timeLabel(topOffer.pickupAt)}, {topOffer.pickupAddress}</span></span><span className="text-right"><strong className="block font-display text-xl font-medium tabular-nums">{formatEuros(topOffer.netCents)}</strong><span className="block text-xs text-muted">pour toi</span></span><Chevron/></Link>}
  {onboardingFirst&&bookingPage&&<PilotBookingCard state={bookingPage}/>}
  <div className="grid min-w-0 grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
   <div className="grid min-w-0 gap-8">
    <section aria-labelledby="course-prioritaire" className="grid min-w-0 gap-6 rounded-3xl bg-deep p-5 text-surface sm:p-8">
     <div className="flex flex-wrap items-center justify-between gap-2"><h2 id="course-prioritaire" className="text-base font-medium text-mist">{active?"Course en cours":"Prochaine course"}</h2>{current&&<span className="text-sm text-mist">{paymentBlocked?paymentLabel(nextPayment!):STATUS_LABELS[current.status]??current.status}</span>}</div>
     {current?<>
      <p className="flex flex-wrap items-baseline gap-x-4"><span className="font-display text-6xl font-medium leading-none tracking-tight tabular-nums sm:text-7xl">{timeLabel(current.pickupAt)}</span><span className="text-lg text-mist">{dayLabel(current.pickupAt,now)}</span></p>
      <RouteLine from={current.pickupAddress} to={current.dropoffAddress} dark large/>
      {paymentBlocked&&<p role="status" className="rounded-xl bg-accent-soft p-3 text-sm font-medium text-ink">Départ non validé : vérifie le règlement depuis la fiche de course.</p>}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
       {drivable&&<Link href="/espace/conduite" className="relais-etape inline-flex min-h-14 grow items-center justify-center rounded-xl bg-mint px-6 text-lg font-semibold text-deep focus-visible:outline-white sm:grow-0">{active?"Reprendre la conduite":"Mode conduite"}</Link>}
       <Link href={`/espace/courses/${current.id}`} className={drivable?"inline-flex min-h-11 items-center gap-1 font-medium text-mist hover:text-white focus-visible:outline-white":"relais-action inline-flex min-h-14 items-center justify-center rounded-xl bg-mint px-6 font-semibold text-deep focus-visible:outline-white"}>{paymentBlocked?"Consulter la course":active?"Ouvrir la course en cours":"Ouvrir la course"}{drivable&&<Chevron/>}</Link>
      </div>
     </>:<><p className="text-xl leading-snug">Aucune course à venir attribuée à toi pour le moment.</p><Link href="/espace/agenda" className="inline-flex min-h-11 w-fit items-center gap-1 font-medium text-mist hover:text-white focus-visible:outline-white">Consulter mon agenda<Chevron/></Link></>}
    </section>
    <section aria-labelledby="aujourdhui" className="grid min-w-0 gap-3">
     <SectionHead id="aujourdhui" title="Aujourd’hui" href="/espace/agenda" link="Mon agenda"/>
     {today.length===0?<p className="text-muted">Rien de prévu aujourd’hui.</p>:<>
      <ol className="grid">{today.map((r,i)=>{const last=i===today.length-1,isNext=current?.id===r.id;return <li key={r.id} className="grid grid-cols-[3.25rem_0.75rem_minmax(0,1fr)] gap-x-3 sm:gap-x-4">
       <span className="pt-3 text-right font-display text-lg font-medium leading-6 tabular-nums">{timeLabel(r.pickupAt)}</span>
       <span aria-hidden="true" className="flex flex-col items-center"><span className={`h-4.5 w-px ${i===0?"":"bg-brand/30"}`}/><span className={`size-3 shrink-0 rounded-full border-2 ${isNext?"border-accent bg-accent":"border-brand bg-surface"}`}/><span className={`w-px grow ${last?"":"bg-brand/30"}`}/></span>
       <Link href={`/espace/courses/${r.id}`} className="relais-action mb-1 flex min-w-0 items-start justify-between gap-4 rounded-xl px-3 py-3 hover:bg-raised"><span className="min-w-0"><span className="block break-words font-medium leading-6">{rideTitle(r)}</span><span className="block break-words text-sm text-muted">{r.pickupAddress} → {r.dropoffAddress}</span>{tight.has(r.id)&&<span className="mt-1.5 inline-block rounded-md bg-accent-soft px-2 py-1 text-xs font-medium text-ink">Enchaînement serré</span>}</span><span className="shrink-0 text-right"><span className="block font-medium leading-6 tabular-nums">{formatEuros(r.totalCents)}</span><span className="block text-sm text-muted">{r.status==="draft"||r.status==="quoted"?STATUS_LABELS[r.status]:(agendaRoleLabel(r)??STATUS_LABELS[r.status]??r.status)}</span></span></Link>
      </li>;})}</ol>
      {dash.today.length>today.length&&<p className="text-sm text-muted">{today.length} sur {dash.today.length} courses affichées, la suite dans l’agenda.</p>}</>}
    </section>
   </div>
   <div className="grid min-w-0 gap-8">
    <section aria-labelledby="a-traiter" className="grid min-w-0 gap-3">
     <SectionHead id="a-traiter" title="À traiter" href="/espace/courses?vue=a-traiter" link="Tout voir"/>
     {priorities===null&&<Notice>Priorités opérationnelles indisponibles. Vérifie tes courses dans l’agenda.</Notice>}
     {incomplete&&<Notice>Compteurs indisponibles pour certaines actions. Ouvre les outils pour vérifier.</Notice>}
     {late&&<div className="grid gap-2">
      <h3 className="text-sm font-medium">À vérifier maintenant, {count(late.total,"dossier","dossiers")}</h3>
      <ul className={group+" border-accent/50"}>{late.items.map(r=><li key={r.id}><Row prefetch={false} href={`/espace/courses/${r.id}`} detail={<>{r.reference}, {dayLabel(r.pickupAt,now)} à {timeLabel(r.pickupAt)}. {r.category==="network"?(r.pickupAt<now?"Horaire prévu dépassé, réseau en attente":"Réseau en attente d’attribution"):"Statut de la course à vérifier"}</>}>{r.category==="network"?"Chauffeur à attribuer":"Horaire dépassé"}</Row></li>)}</ul>
      {late.total>late.items.length&&<p className="text-sm text-muted">{late.items.length} sur {late.total} dossiers affichés. <Link href="/espace/courses" className="font-medium text-brand underline">Mes courses</Link>, <Link href="/espace/courses?vue=passees" className="font-medium text-brand underline">Historique</Link></p>}
      <p className="text-xs text-muted">Vérifie le dossier : un horaire dépassé ne signifie pas un retard confirmé.</p>
     </div>}
     {tasks.length===0?<p className="text-muted">{hasOperationalWork?"Aucune autre action commerciale signalée.":"Rien à traiter pour le moment."}</p>:<ul className={group}>{tasks.map(t=><li key={t.href}><Row href={t.href} detail={t.detail}>{t.label}</Row></li>)}</ul>}
    </section>
    <section aria-labelledby="mois" className="grid gap-3">
     <SectionHead id="mois" title="Ce mois-ci" href="/espace/chiffres" link="Mes chiffres"/>
     <dl className="grid grid-cols-[auto_minmax(0,1fr)] divide-x divide-line border-y border-line py-4"><div className="pr-6"><dt className="text-sm text-muted">Courses terminées</dt><dd className="mt-1 font-display text-3xl font-medium tabular-nums">{dash.month.rides}</dd></div><div className="min-w-0 pl-6"><dt className="text-sm text-muted">Facturé TTC</dt><dd className="mt-1 break-words font-display text-3xl font-medium tabular-nums"><CountUp cents={dash.month.invoicedCents}/></dd></div></dl>
     <p className="text-xs text-muted">Montant facturé, pas le montant encaissé.</p>
    </section>
    {setup.length>0&&<section aria-labelledby="demarrer" className="grid gap-3"><h2 id="demarrer" className="text-xl">Pour bien démarrer</h2><ul className={group}>{setup.map(s=><li key={s.label}><Row href={s.href}>{s.label}</Row></li>)}</ul></section>}
   </div>
  </div>
  {!onboardingFirst&&bookingPage&&(bookingPage.kind==="ready"?<details className="border-t border-line"><summary className="min-h-14 cursor-pointer content-center font-medium">Ma page de réservation</summary><div className="pb-4"><PilotBookingCard state={bookingPage}/></div></details>:<PilotBookingCard state={bookingPage}/>)}
  {footer}
 </main>;
}
