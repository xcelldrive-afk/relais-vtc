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
import {canDrive} from "@/lib/rides/driving";
import {paymentBlocksDeparture,paymentLabel,type PaymentStatus} from "@/lib/payments/required-payment";

type Props={
 firstName?:string;driver:{slug:string;company_name:string;city:string|null;status:"pending"|"verified"|"suspended"};
 dash:Dashboard;offerCount:number|null;followups:number|null;bookingPage:PilotBookingPage|null;now:Date;footer:ReactNode;priorities?:PilotDriverPriorities|null;nextPayment?:PaymentStatus;topOffer?:{shareId:string;netCents:number;pickupAt:Date;pickupAddress:string}|null;
};
const panel="grid min-w-0 content-start gap-3 rounded-3xl border border-line bg-raised p-4 sm:gap-4 sm:p-6";
const shortcut="relais-action grid min-h-20 min-w-0 content-start justify-items-center gap-1.5 rounded-2xl border border-line bg-raised px-1 py-3 text-center hover:bg-brand-soft sm:justify-items-start sm:p-4 sm:text-left";
const iconPaths={
 clients:"M16 20v-1a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v1m14-13a3 3 0 0 1 0 6m6 7v-1a4 4 0 0 0-3-3.9M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
 fleet:"M3 14h18v5H3zM5 14l2-5h10l2 5M6 19v2m12-2v2M8 5h8M10 2h4",
 offers:"M3 7h15m-4-4 4 4-4 4m7 6H6m4-4-4 4 4 4",
 numbers:"M4 20V4m0 16h17M8 16v-4m5 4V8m5 8V5"
} as const;
function Icon({kind}:{kind:keyof typeof iconPaths}){
 return <span className="grid size-9 place-items-center rounded-xl bg-brand-soft text-brand"><svg aria-hidden="true" focusable="false" className="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={iconPaths[kind]}/></svg></span>
}
const count=(n:number,singular:string,plural:string)=>`${n} ${n===1?singular:plural}`;
export function PilotDriverCockpit({firstName,driver,dash,offerCount,followups,bookingPage,now,footer,priorities,nextPayment,topOffer}:Props){
 const current=dash.nextRide,active=current&&["en_route","arrived","on_board"].includes(current.status);
 const paymentBlocked=!!current&&!active&&nextPayment!==undefined&&paymentBlocksDeparture(nextPayment);
 const drivable=!!current&&!paymentBlocked&&canDrive(current.status);
 const hasOperationalWork=priorities===null||!!priorities?.items.length||paymentBlocked;
 const today=dash.today.slice(0,4),tight=flagTight(dash.today),drafts=Math.max(0,dash.pendingRequests-dash.webRequests);
 const tasks=[
  {n:dash.webRequests,href:"/espace/courses?vue=a-traiter&filtre=web",label:count(dash.webRequests,"demande web","demandes web"),detail:"À confirmer"},
  {n:drafts,href:"/espace/courses?vue=a-traiter&filtre=brouillons",label:count(drafts,"brouillon","brouillons"),detail:"À compléter"},
  {n:dash.openQuotes,href:"/espace/courses/devis",label:count(dash.openQuotes,"devis","devis"),detail:"À préparer ou suivre"},
  {n:offerCount,href:"/espace/propositions",label:offerCount===null?"Consulter les offres":count(offerCount,"offre","offres"),detail:offerCount===null?"Lecture indisponible":"Proposées par des collègues"},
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
 return <main className="mx-auto grid w-full max-w-5xl min-w-0 grid-cols-1 gap-4 px-4 py-4 sm:gap-5 sm:px-5 sm:py-8">
  <header className="relais-cockpit-enter grid min-w-0 gap-1">
   <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-xs font-bold uppercase tracking-widest text-brand">{date}</p><span className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${driver.status==="verified"?"border-brand/25 bg-brand-soft text-brand":"border-line bg-accent-soft text-ink"}`}>{driver.status==="verified"?"Fiche vérifiée":driver.status==="pending"?"En vérification":"Compte suspendu"}</span></div>
   <h1 className="break-words font-display text-3xl font-bold leading-tight sm:text-4xl">Bonjour{firstName?.trim()?` ${firstName.trim()}`:""}</h1>
   <p className="break-words text-sm text-muted">{driver.company_name}{driver.city?` · ${driver.city}`:""}</p>
   {driver.status==="pending"&&<p className="rounded-xl bg-accent-soft p-3 text-sm text-ink">Ta fiche est en cours de vérification par XCELL. Tu peux préparer tes tarifs et ton véhicule.</p>}
   {driver.status==="suspended"&&<p role="status" className="rounded-xl bg-accent-soft p-3 text-sm text-ink">Ton compte est suspendu. Contacte XCELL pour en savoir plus.</p>}
  </header>
  {topOffer&&<Link href={`/espace/propositions/offre/${topOffer.shareId}`} className="relais-cockpit-enter relais-action flex min-h-16 items-center justify-between gap-3 rounded-2xl border-2 border-accent bg-accent-soft px-4 py-3"><span className="min-w-0"><strong className="block">Course proposée · {formatEuros(topOffer.netCents)} pour toi</strong><span className="block truncate text-sm text-muted">{dayLabel(topOffer.pickupAt,now)} à {timeLabel(topOffer.pickupAt)} · {topOffer.pickupAddress}</span></span><span aria-hidden="true">→</span></Link>}
  {onboardingFirst&&bookingPage&&<PilotBookingCard state={bookingPage}/>}
  <div className="grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
   <section aria-labelledby="course-prioritaire" className="relais-cockpit-enter grid min-w-0 gap-3 rounded-3xl bg-ink p-4 text-surface sm:p-7" style={{animationDelay:"55ms"}}>
    <div className="flex flex-wrap items-center justify-between gap-2"><h2 id="course-prioritaire" className="font-display text-2xl font-bold sm:text-3xl">{active?"Course en cours":"Prochaine course"}</h2>{current&&<span className="rounded-full bg-brand-soft px-3 py-1.5 text-xs font-bold text-ink">{paymentBlocked?paymentLabel(nextPayment!):STATUS_LABELS[current.status]??current.status}</span>}</div>
    {current?<>{paymentBlocked&&<p role="status" className="rounded-xl bg-accent-soft p-3 text-sm font-semibold text-ink">Départ non validé : vérifie le règlement depuis la fiche de course.</p>}<p className="text-sm font-semibold text-brand-soft">{dayLabel(current.pickupAt,now)} à {timeLabel(current.pickupAt)} · {current.reference}</p>
     <div className="grid min-w-0 grid-cols-[16px_minmax(0,1fr)] gap-x-3 gap-y-3 rounded-2xl bg-white/10 p-3">
      <div aria-hidden="true" className="relative flex justify-center"><span className="mt-1.5 size-3 rounded-full border-2 border-brand-soft bg-ink"/><span className="relais-cockpit-route absolute left-1/2 top-6 -bottom-4 w-px origin-top bg-brand-soft/60"/></div><div className="min-w-0"><p className="text-xs font-semibold text-brand-soft">Départ</p><p className="break-words text-base font-semibold">{current.pickupAddress}</p></div>
      <div aria-hidden="true" className="flex justify-center"><span className="mt-1.5 size-3 rounded-sm bg-brand-soft"/></div><div className="min-w-0"><p className="text-xs font-semibold text-brand-soft">Arrivée</p><p className="break-words text-base font-semibold">{current.dropoffAddress}</p></div>
     </div>{drivable&&<Link href="/espace/conduite" className="relais-etape flex min-h-16 items-center justify-between gap-3 rounded-2xl bg-mint px-5 font-display text-xl font-bold text-deep focus-visible:outline-white">{active?"Reprendre la conduite":"Mode conduite"}<span aria-hidden="true">→</span></Link>}
     <Link href={`/espace/courses/${current.id}`} className={drivable?"flex min-h-11 items-center justify-center gap-2 text-sm font-semibold text-brand-soft underline focus-visible:outline-white":"relais-action flex min-h-12 items-center justify-between gap-3 rounded-xl bg-brand-soft px-4 font-bold text-ink focus-visible:outline-white"}>{paymentBlocked?"Consulter la course":active?"Ouvrir la course en cours":"Ouvrir la course"}<span aria-hidden="true">→</span></Link>
    </>:<><p className="leading-relaxed text-brand-soft">Aucune course à venir attribuée à toi pour le moment.</p><Link href="/espace/agenda" className="relais-action flex min-h-12 items-center justify-between rounded-xl border border-white/25 px-4 font-semibold text-surface">Consulter mon agenda<span aria-hidden="true">→</span></Link></>}
    <div className="grid grid-cols-2 gap-2"><Link href="/espace/courses/nouvelle" className="relais-action flex min-h-12 items-center justify-center rounded-xl bg-brand px-3 text-sm font-bold text-brand-ink focus-visible:outline-white">+ Nouvelle course</Link><Link href="/espace/courses/nouvelle#coller-demande" className="relais-action flex min-h-12 items-center justify-center rounded-xl border border-white/25 px-3 text-center text-sm font-semibold text-surface">Coller une demande</Link></div>
   </section>
   <section aria-labelledby="a-traiter" className={panel+" relais-cockpit-enter"} style={{animationDelay:"110ms"}}>
    <div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-xs font-bold uppercase tracking-widest text-brand">Priorités</p><h2 id="a-traiter" className="mt-1 font-display text-xl font-bold">À traiter</h2></div><Link href="/espace/courses?vue=a-traiter" className="inline-flex min-h-11 items-center text-sm font-semibold text-brand underline">Mes demandes</Link></div>
    {priorities===null&&<p role="status" className="rounded-xl bg-accent-soft p-3 text-sm">Priorités opérationnelles indisponibles. Vérifie tes courses dans l’agenda.</p>}
    {!!priorities?.items.length&&<div className="grid gap-2 rounded-2xl border border-accent/40 bg-accent-soft/50 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-display font-bold">À vérifier maintenant</h3>
        <span className="rounded-full bg-raised px-2.5 py-1 text-xs font-bold tabular-nums">{count(priorities.total,"dossier","dossiers")}</span>
      </div>
      <ul className="grid gap-2">{priorities.items.map(r=><li key={r.id}>
        <Link prefetch={false} href={`/espace/courses/${r.id}`} className="relais-action flex min-h-14 min-w-0 items-center justify-between gap-2 rounded-xl border border-line bg-raised px-3 py-2 hover:bg-sunken">
          <span className="grid min-w-0 gap-1"><strong className="break-words text-sm">{r.category==="network"?"Chauffeur à attribuer":"Horaire dépassé"}</strong>
            <span className="break-words text-xs text-muted">{r.reference} · {dayLabel(r.pickupAt,now)} à {timeLabel(r.pickupAt)}</span>
            <span className="text-xs text-muted">{r.category==="network"?(r.pickupAt<now?"Horaire prévu dépassé · réseau en attente":"Réseau en attente d’attribution"):"Statut de la course à vérifier"}</span>
          </span><span aria-hidden="true" className="text-brand">→</span>
        </Link>
      </li>)}</ul>
      {priorities.total>priorities.items.length&&<p className="text-xs text-muted">{priorities.items.length} sur {priorities.total} dossiers affichés. <Link href="/espace/courses" className="font-semibold text-brand underline">Mes courses</Link> · <Link href="/espace/courses?vue=passees" className="font-semibold text-brand underline">Historique</Link></p>}
      <p className="text-xs text-muted">Vérifie le dossier : un horaire dépassé ne signifie pas un retard confirmé.</p>
    </div>}
    {incomplete&&<p role="status" className="rounded-xl bg-accent-soft p-3 text-sm">Compteurs indisponibles pour certaines actions. Ouvre les outils pour vérifier.</p>}
    {tasks.length===0?<p className="rounded-xl bg-sunken p-4 text-sm text-muted">{hasOperationalWork?"Aucune autre action commerciale signalée.":"Rien à traiter pour le moment."}</p>:<ul className="grid gap-1.5">{tasks.map(t=><li key={t.href}><Link href={t.href} className="relais-action flex min-h-12 min-w-0 items-center justify-between gap-3 rounded-xl bg-sunken px-3 py-1.5 hover:bg-brand-soft"><span className="flex min-w-0 flex-wrap items-baseline gap-x-2"><strong className="break-words text-sm">{t.label}</strong><span className="text-xs text-muted">{t.detail}</span></span><span aria-hidden="true" className="text-brand">→</span></Link></li>)}</ul>}
   </section>
  </div>
  <section className="relais-cockpit-enter grid min-w-0 gap-3" aria-labelledby="acces-rapides" style={{animationDelay:"155ms"}}>
   <h2 id="acces-rapides" className="font-display text-xl font-bold">Mon activité</h2>
   <div className="grid grid-cols-4 gap-2 sm:gap-3">
    {([{href:"/espace/clients",kind:"clients",label:"Clients",detail:"Clients et commissions"},{href:"/espace/propositions",kind:"offers",label:"Offres",detail:offerCount===null?"À consulter":offerCount===0?"Aucune offre visible":count(offerCount,"offre reçue","offres reçues")},{href:"/espace/profil/flotte",kind:"fleet",label:"Flotte",detail:"Équipe et créneaux"},{href:"/espace/chiffres",kind:"numbers",label:"Chiffres",detail:"Activité et facturation"}] as const).map(s=><Link key={s.href} href={s.href} className={shortcut}><div className="flex items-center justify-between gap-2"><Icon kind={s.kind}/></div><strong className="break-words text-xs sm:text-base">{s.label}</strong><span className="sr-only break-words text-xs text-muted sm:not-sr-only">{s.detail}</span></Link>)}
   </div>
  </section>
  <div className="grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
   <section aria-labelledby="aujourdhui" className={panel+" relais-cockpit-enter"} style={{animationDelay:"180ms"}}>
    <div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-xs font-bold uppercase tracking-widest text-brand">Planning</p><h2 id="aujourdhui" className="font-display text-xl font-bold">Aujourd’hui</h2></div><Link href="/espace/agenda" className="inline-flex min-h-11 items-center text-sm font-semibold text-brand underline">Mon agenda →</Link></div>
    {today.length===0?<p className="rounded-xl bg-sunken p-4 text-sm text-muted">Rien de prévu aujourd’hui.</p>:<>
     {dash.today.length>today.length&&<p className="text-xs text-muted">{today.length} sur {dash.today.length} courses chargées · voir l’agenda complet.</p>}
     <ul className="grid gap-2">{today.map(r=><li key={r.id}><Link href={`/espace/courses/${r.id}`} className={`relais-action grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-start gap-3 rounded-xl border p-3 hover:bg-sunken ${tight.has(r.id)?"border-accent":"border-line"}`}><span className="font-display text-lg font-bold tabular-nums">{timeLabel(r.pickupAt)}</span><span className="grid min-w-0 gap-1"><span className="break-words text-sm font-semibold">{rideTitle(r)}</span><span className="break-words text-xs text-muted">{r.pickupAddress} → {r.dropoffAddress}</span><span className="flex flex-wrap items-center justify-between gap-1 text-xs"><span>{r.status==="draft"||r.status==="quoted"?STATUS_LABELS[r.status]:(agendaRoleLabel(r)??STATUS_LABELS[r.status]??r.status)}</span><strong className="tabular-nums">{formatEuros(r.totalCents)}</strong></span>{tight.has(r.id)&&<span className="w-fit rounded-md bg-accent-soft px-2 py-1 text-xs font-semibold">Enchaînement serré</span>}</span></Link></li>)}</ul></>}
   </section>
   <div className="grid min-w-0 gap-5">
    <section aria-labelledby="mois" className={panel+" relais-cockpit-enter"} style={{animationDelay:"220ms"}}><div className="flex flex-wrap items-center justify-between gap-2"><h2 id="mois" className="font-display text-xl font-bold">Ce mois-ci</h2><Link href="/espace/chiffres" className="inline-flex min-h-11 items-center text-sm font-semibold text-brand underline">Mes chiffres →</Link></div><div className="grid grid-cols-2 gap-2"><div className="rounded-2xl bg-sunken p-4"><p className="text-xs font-semibold text-muted">Courses terminées</p><strong className="mt-1 block font-display text-2xl tabular-nums">{dash.month.rides}</strong></div><Link href="/espace/documents" className="relais-action rounded-2xl bg-brand-soft p-4"><p className="text-xs font-semibold text-brand">Facturé TTC</p><strong className="mt-1 block break-words font-display text-2xl text-ink tabular-nums"><CountUp cents={dash.month.invoicedCents}/></strong><p className="mt-2 text-xs text-muted">Pas le montant encaissé</p></Link></div></section>
    {setup.length>0&&<section aria-labelledby="demarrer" className={panel}><h2 id="demarrer" className="font-display text-xl font-bold">Pour bien démarrer</h2><ul className="grid gap-1">{setup.map(s=><li key={s.label}><Link href={s.href} className="flex min-h-11 items-center text-sm font-semibold text-brand underline">{s.label}</Link></li>)}</ul></section>}
   </div>
  </div>
  {!onboardingFirst&&bookingPage&&(bookingPage.kind==="ready"?<details className="rounded-2xl bg-raised px-4"><summary className="min-h-12 cursor-pointer content-center font-semibold">Tester ma page de réservation</summary><div className="pb-4"><PilotBookingCard state={bookingPage}/></div></details>:<PilotBookingCard state={bookingPage}/>)}
  {footer}
 </main>;
}
