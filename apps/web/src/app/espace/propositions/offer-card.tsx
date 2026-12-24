import { formatEuros, formatParis, OPTION_LABELS, type OptionKind } from "@relais/shared";
import Link from "next/link";
import type { OfferFeedItem } from "@/lib/dispatch/offer-agenda";
import type { Offer } from "@/lib/sharing/shares";
import { AcceptButton } from "./accept-button";

const time = (d: Date) => new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit", day: "numeric", month: "short" }).format(d);

export function OfferCard({item,now}:{item:OfferFeedItem<Offer>;now:Date}) {
  const {offer:o,conflict}=item;
  const options=Object.entries(o.options) as [OptionKind,number][];
  const urgency=+o.expiresAt-+now<=30*60_000;
  return <li className="grid gap-4 rounded-[1.5rem] border border-hairline bg-raised p-4 sm:p-5">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <span className={`rounded-full px-3 py-1 text-xs font-bold ${o.targeted?"bg-brand-soft text-brand":"bg-sunken text-muted"}`}>{o.targeted?"Pour toi seulement":"Offre réseau"}</span>
      <span className={`text-xs font-semibold ${urgency?"rounded-full bg-accent-soft px-3 py-1 text-ink":"text-muted"}`}>{urgency?"Expire bientôt · ":""}Avant le {time(o.expiresAt)}</span>
    </div>
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><p className="text-xs font-bold uppercase tracking-wider text-muted">Prise en charge</p><p className="mt-1 font-display text-xl font-bold">{formatParis(o.pickupAt)}</p></div>
      <div className="rounded-2xl bg-brand-soft px-4 py-2 text-brand">
        <p className="text-xs font-semibold">Montant chauffeur estimé</p>
        <p className="font-display text-2xl font-bold tabular-nums">{formatEuros(o.netCents)}</p>
      </div>
    </div>
    <ol className="relative grid gap-3 before:absolute before:bottom-4 before:left-[9px] before:top-4 before:w-px before:bg-line before:content-['']">
      <li className="relative flex items-start gap-3"><span aria-hidden="true" className="mt-1 grid size-5 shrink-0 place-items-center rounded-full border-2 border-brand bg-raised"><span className="size-2 rounded-full bg-brand"/></span><span className="min-w-0"><span className="block text-xs text-muted">Départ</span><strong className="block break-words">{o.pickupAddress}</strong></span></li>
      <li className="relative flex items-start gap-3"><span aria-hidden="true" className="mt-1 grid size-5 shrink-0 place-items-center rounded-md bg-brand"><span className="size-2 bg-raised"/></span><span className="min-w-0"><span className="block text-xs text-muted">Arrivée</span><strong className="block break-words">{o.dropoffAddress}</strong></span></li>
    </ol>
    <div className="flex flex-wrap gap-2 text-xs font-semibold text-muted">
      {[(({van:"Van",berline:"Berline",premium:"Premium",electrique:"Électrique"} as Record<string,string>)[o.vehicleCategory]??"Véhicule à vérifier"), `${o.passengers} passager${o.passengers>1?"s":""}`,`${o.luggage} bagage${o.luggage>1?"s":""}`,...options.map(([kind,q])=>q>1?`${OPTION_LABELS[kind]} × ${q}`:OPTION_LABELS[kind])].map((label,index)=><span key={index} className="rounded-lg bg-sunken px-2.5 py-1.5">{label}</span>)}
    </div>
    <div className={`rounded-xl p-3 text-sm ${conflict===null?"bg-brand-soft text-brand":"bg-accent-soft text-ink"}`}>
      <p className="font-semibold">{conflict===null?"Aucun conflit détecté":conflict==="absence"?"Absence déclarée":conflict==="course"?"Chevauchement possible":"Agenda non vérifié"}</p>
      <p className="mt-1 text-xs">{conflict===null?"Contrôle indicatif sur la durée estimée. Vérifie ton trajet et ton planning.":"Vérifie ton planning avant d’accepter."}</p>
    </div>
    <p className="text-sm text-muted">Partagée par <strong className="text-ink">{o.fromCompany}</strong></p>
    <Link href={`/espace/propositions/offre/${o.shareId}`} className="flex min-h-11 items-center justify-center rounded-xl border border-line px-4 text-sm font-semibold text-brand">Voir en plein écran</Link>
    <AcceptButton shareId={o.shareId}/>
  </li>;
}

