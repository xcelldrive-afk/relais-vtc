import Link from "next/link";
import { nantesEntry } from "@/lib/passenger-journey";

type Symbol = "pin" | "plane" | "train" | "person" | "clock";
function Icon({kind}: {kind:Symbol}) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="size-6">
    {kind==="pin"?<><path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2.3"/></>:
    kind==="plane"?<path d="m3 13 8 2 3 6 2-1-1-7 5-4c2-2 2-4 0-5-1-1-3 0-4 1l-5 5-7-1-1 4Z"/>:
    kind==="train"?<><rect x="5" y="3" width="14" height="15" rx="4"/><path d="M5 11h14M8 21l2-3m6 3-2-3M8 15h1m6 0h1"/></>:
    kind==="person"?<><circle cx="12" cy="8" r="4"/><path d="M4 21v-2a7 7 0 0 1 7-7h2a7 7 0 0 1 7 7v2"/></>:
    <><circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/></>}
  </svg>;
}

/** Schéma de mobilité original, volontairement non géographique : pas de GPS simulé. */
function MobilityIllustration() {
  return <div className="relative min-h-60 overflow-hidden rounded-[1.75rem] bg-[#123e3c] sm:min-h-80">
    <svg aria-hidden="true" viewBox="0 0 480 320" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full">
      <defs><pattern id="mobility-grid" width="28" height="28" patternUnits="userSpaceOnUse"><path d="M28 0H0V28" stroke="#71958a" strokeOpacity=".12" fill="none"/></pattern></defs>
      <rect width="480" height="320" fill="url(#mobility-grid)"/>
      <path d="M-20 240C65 204 91 261 174 224S285 119 365 138 440 179 510 99" stroke="#417b75" strokeWidth="42" strokeOpacity=".6" fill="none"/>
      <g fill="#1e5550" stroke="#567e75" strokeWidth="1">
        <path d="m37 43 90 2-4 46-90-12Z"/><path d="m140 45 63-14 17 61-78 9Z"/><path d="m229 30 88 9-2 54-75-3Z"/><path d="m345 37 96 10-10 64-77-20Z"/>
        <path d="m35 99 90 9 2 57-96 2Z"/><path d="m143 117 67-6 10 69-71 16Z"/><path d="m241 113 68-4-10 44-50 24Z"/>
        <path d="m37 255 83-1 9 52-92 1Z"/><path d="m201 253 67-36 19 77-89 16Z"/><path d="m309 206 71-24 4 57-64 23Z"/><path d="m400 192 44-19 9 103-59 12Z"/>
      </g>
      <path d="M74 139H123q20 0 20 20v47q0 22 22 22h45q22 0 22-22v-75q0-24 24-24h136" stroke="#153230" strokeWidth="12" strokeLinecap="round" fill="none"/>
      <path className="relais-route-draw" pathLength="1" d="M74 139H123q20 0 20 20v47q0 22 22 22h45q22 0 22-22v-75q0-24 24-24h136" stroke="#c0ebd2" strokeWidth="4" strokeLinecap="round" fill="none"/>
      <circle cx="74" cy="139" r="17" fill="#123e3c" stroke="#c0ebd2" strokeWidth="2"/><circle cx="74" cy="139" r="7" fill="#c0ebd2"/>
      <circle cx="392" cy="107" r="19" fill="#f3efe0"/><path d="m384 107 5 5 10-12" stroke="#123e3c" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
      <g transform="translate(214 145) rotate(-90 18 18)"><rect x="0" y="0" width="36" height="36" rx="12" fill="#f3efe0"/><path d="M8 20l3-7h14l3 7v7H8v-7Z" fill="#123e3c"/><path d="M12 19h12" stroke="#f3efe0" strokeWidth="2"/></g>
    </svg>
    <div className="absolute left-4 top-4 rounded-full border border-white/20 bg-[#123e3c] px-3 py-1.5 text-xs font-semibold tracking-wide text-[#d0e8df]">Relais VTC · mobilité sur réservation</div>
    <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between gap-2"><div className="rounded-2xl bg-[#f3efe0] px-3 py-2.5 text-[#123e3c]"><p className="text-xs font-semibold">Votre trajet</p><p className="text-sm font-bold">À votre rythme.</p></div><p className="rounded-lg bg-[#123e3c] px-2 py-1 text-[10px] text-[#c5e1d7]">Illustration, non cartographique</p></div>
  </div>;
}

const destinations = [
  {kind:"pin",label:"Une adresse",detail:"Départ et destination de votre choix",href:nantesEntry("adresse")},
  {kind:"plane",label:"Aéroport Nantes Atlantique",detail:"Aller ou retour",href:nantesEntry("aeroport")},
  {kind:"train",label:"Gare de Nantes",detail:"Correspondance ou arrivée",href:nantesEntry("gare")},
] as const;

export function PassengerHome() {
  return <section aria-labelledby="titre-passager" className="grid gap-5 pb-12 pt-3 lg:grid-cols-[1.06fr_1fr] lg:items-stretch lg:gap-8 lg:pb-20 lg:pt-8">
    <div className="relais-reveal grid content-center gap-4">
      <p className="w-fit rounded-full bg-brand-soft px-3 py-1 text-xs font-semibold tracking-wide text-brand">Nantes · Trajets sur réservation</p>
      <h1 id="titre-passager" className="max-w-[13ch] text-[clamp(2.6rem,6vw,4.8rem)] font-bold leading-[1.02]">Votre chauffeur, votre trajet.</h1>
      <p className="max-w-lg leading-relaxed text-muted">Choisissez une destination et retrouvez un chauffeur de confiance. Consultez le prix avant d’envoyer votre demande.</p>
      <div className="overflow-hidden rounded-[1.75rem] border border-line bg-raised p-4 shadow-[0_20px_50px_-40px_rgba(18,62,60,.55)] sm:p-5">
        <h2 className="mb-3 text-xl font-bold">Où allez-vous ?</h2>
        <div className="grid gap-2">
          {destinations.map((d,i)=><Link key={d.kind} href={d.href} className={`relais-action flex min-h-16 items-center gap-3 rounded-2xl px-3 py-2.5 ${i===0?"bg-brand text-brand-ink":"border border-hairline bg-surface hover:bg-brand-soft"}`}>
            <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${i===0?"bg-white/15":"bg-brand-soft text-brand"}`}><Icon kind={d.kind}/></span>
            <span className="min-w-0 flex-1"><span className="block font-semibold">{d.label}</span><span className={`block text-xs ${i===0?"text-white/90":"text-muted"}`}>{d.detail}</span></span><span aria-hidden="true" className="text-lg">→</span>
          </Link>)}
        </div>
        <p className="mt-3 text-xs leading-relaxed text-muted">Votre demande doit être confirmée par le chauffeur. Aucun paiement réel pendant le pilote.</p>
      </div>
      <Link href="/chauffeurs" className="min-h-11 w-fit content-center font-semibold text-brand underline underline-offset-4">Consulter les autres villes</Link>
    </div>
    <div className="relais-reveal relais-reveal-next grid content-start gap-3 lg:content-center">
      <MobilityIllustration/>
      <section aria-label="Vos accès personnels" className="divide-y divide-hairline rounded-[1.5rem] border border-line bg-raised px-4 sm:px-5">
        {([{href:"/passager",icon:"person",label:"Mon chauffeur habituel",text:"Retrouver mon chauffeur ou demander le réseau."},{href:"/passager/courses",icon:"clock",label:"Mes réservations",text:"Consulter l’état de mes demandes et mon historique."}] as const).map(item=><Link key={item.href} href={item.href} className="group flex min-h-20 items-center gap-3 py-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand"><Icon kind={item.icon}/></span>
          <span className="min-w-0 flex-1"><span className="block font-bold group-hover:text-brand">{item.label}</span><span className="block text-xs leading-relaxed text-muted">{item.text}</span></span>
          <span aria-hidden="true" className="text-brand">→</span></Link>)}
      </section>
      <p className="px-1 text-xs text-muted">Un compte passager est nécessaire pour retrouver votre historique et votre chauffeur rattaché.</p>
    </div>
  </section>;
}
