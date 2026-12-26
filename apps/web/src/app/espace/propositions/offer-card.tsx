import { formatEuros, formatParis, OPTION_LABELS, type OptionKind } from "@relais/shared";
import Link from "next/link";
import type { OfferFeedItem } from "@/lib/dispatch/offer-agenda";
import type { Offer } from "@/lib/sharing/shares";
import { Icon } from "@/components/icons";
import { btn, RouteLine } from "@/components/ui";
import { AcceptButton } from "./accept-button";

const time = (d: Date) => new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit", day: "numeric", month: "short" }).format(d);

export function OfferCard({item,now,vehicleNote=null}:{item:OfferFeedItem<Offer>;now:Date;vehicleNote?:string|null}) {
  const {offer:o,conflict}=item;
  const options=Object.entries(o.options) as [OptionKind,number][];
  const urgency=+o.expiresAt-+now<=30*60_000;
  const vehicle=({van:"Van",berline:"Berline",premium:"Premium",electrique:"Électrique"} as Record<string,string>)[o.vehicleCategory]??"Véhicule à vérifier";
  const facts=[vehicle,`${o.passengers} passager${o.passengers>1?"s":""}`,`${o.luggage} bagage${o.luggage>1?"s":""}`,...options.map(([kind,q])=>q>1?`${OPTION_LABELS[kind]} × ${q}`:OPTION_LABELS[kind])];
  return <li className="grid gap-5 rounded-2xl border border-line bg-raised p-5">
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div><p className="text-sm text-muted">Prise en charge</p><p className="font-display text-2xl font-medium tabular-nums">{formatParis(o.pickupAt)}</p></div>
      <div className="sm:text-right"><p className="text-sm text-muted">Montant chauffeur estimé</p><p className="font-display text-3xl font-medium tabular-nums text-brand">{formatEuros(o.netCents)}</p></div>
    </div>
    <RouteLine from={o.pickupAddress} to={o.dropoffAddress}/>
    <div className="grid gap-1 border-y border-hairline py-4 text-sm">
      <p>{facts.join(", ")}</p>
      <p className="text-muted">Partagée par <strong className="font-medium text-ink">{o.fromCompany}</strong></p>
      {o.targeted&&<p className="font-medium text-brand">Pour toi seulement</p>}
      <p className={urgency?"w-fit rounded-lg bg-accent-soft px-2.5 py-1 font-medium text-ink":"text-muted"}>{urgency?"Expire bientôt, réponds avant":"Réponds avant"} le {time(o.expiresAt)}</p>
    </div>
    {vehicleNote&&<p className="rounded-xl bg-accent-soft p-3 text-sm font-medium text-ink">{vehicleNote}</p>}
    <div className={conflict===null?"text-sm":"rounded-xl bg-accent-soft p-3 text-sm text-ink"}>
      <p className={conflict===null?"flex items-center gap-2 font-medium text-brand":"font-medium"}>{conflict===null&&<Icon name="check" className="size-4"/>}{conflict===null?"Aucun conflit détecté":conflict==="absence"?"Absence déclarée":conflict==="course"?"Chevauchement possible":conflict==="prive"?"Rendez-vous privé à cette heure":"Agenda non vérifié"}</p>
      <p className="mt-0.5 text-muted">{conflict===null?"Contrôle indicatif sur la durée estimée. Vérifie ton trajet et ton planning.":"Vérifie ton planning avant d’accepter."}</p>
    </div>
    <div className="grid gap-1"><AcceptButton shareId={o.shareId}/><Link href={`/espace/propositions/offre/${o.shareId}`} className={btn.quiet+" justify-self-center"}>Voir en plein écran</Link></div>
  </li>;
}
