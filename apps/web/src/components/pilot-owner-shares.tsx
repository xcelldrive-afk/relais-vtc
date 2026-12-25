import {formatParis} from "@relais/shared";
import Link from "next/link";
import { group, SearchForm, Tabs } from "./ui";
import {OWNER_SHARE_PAGE_SIZE,ownerSharesHref,type OwnerShareData,type OwnerShareQuery,type OwnerShareState} from "@/lib/sharing/pilot-owner-followup";
const labels:Record<OwnerShareState,string>={open:"Offre en attente",soon:"Échéance proche",expired:"Offre expirée",assigned:"Chauffeur attribué",returned:"Course rendue",withdrawn:"Offre retirée ou refusée",closed:"Dossier clos",past:"Départ passé",review:"Dossier à vérifier"};
const details:Record<OwnerShareState,string>={open:"Proposée, aucune prise en charge garantie.",soon:"Échéance dans les 2 h : vérifie la disponibilité d’un collègue.",expired:"Vérifie le dossier et retire l’offre si elle est encore en attente, avant de repartager.",assigned:"L’attribution est enregistrée. Consulte le dossier pour suivre la course.",returned:"Le collègue a rendu la course. Vérifie le départ avant de la reprendre ou la repartager.",withdrawn:"La dernière offre n’est plus active. Vérifie les possibilités de reprise.",closed:"Ce dossier n’est plus à partager.",past:"L’heure prévue est dépassée. Vérifie le dossier sans relancer automatiquement.",review:"L’état de l’offre et de la course ne correspond pas à une attribution vérifiée."};
const urgent=(s:OwnerShareState)=>["soon","expired","returned","review"].includes(s);
export function PilotOwnerShares({data,query}:{data:OwnerShareData|null;query:OwnerShareQuery}){
 if(!data)return <p role="alert" className="rounded-2xl bg-accent-soft p-4 text-sm">Le suivi des partages est indisponible. Réessaie plus tard ; aucune conclusion n’est tirée sur les dossiers.</p>;
 const c=data.counts,reprendre=c.review+c.returned+c.expired+c.withdrawn,actives=c.open+c.soon,closes=c.closed+c.past,suivre=reprendre+actives+c.assigned;
 const tabs=[["suivre","À suivre",suivre],["reprendre","À reprendre",reprendre],["actives","En attente",actives],["attribuees","Attribuées",c.assigned],["closes","Historique",closes],["tout","Tous",suivre+closes]] as const;
 const href=(page:number)=>ownerSharesHref({...query,page});
 return <section className="grid gap-4">
  <p className="text-sm text-muted">Une offre en attente ne réserve pas un collègue. La commission est le taux enregistré, pas un versement.</p>
  <SearchForm id="partage-search" label="Rechercher un partage" placeholder="Adresse ou n°" defaultValue={query.q} hidden={{etat:query.filter}}/>
  <Tabs label="Filtrer les partages" items={tabs.map(([filter,name,count])=>({href:ownerSharesHref({...query,page:1,filter}),name,count,active:filter===query.filter}))}/>
  {query.q&&<p className="text-sm text-muted">{data.matched} {data.matched>1?"dossiers trouvés":"dossier trouvé"}</p>}
  {!data.items.length?<p className="py-6 text-muted">Aucun partage dans cette liste.</p>:<ul className={group}>{data.items.map(item=><li key={item.id}>
    <Link href={`/espace/courses/${item.id}`} className="grid min-w-0 gap-1.5 p-4 hover:bg-sunken">
      <span className="flex flex-wrap items-baseline justify-between gap-2"><span className="font-semibold">{item.reference}</span><span className="text-sm font-bold tabular-nums">{item.commissionBp===0?"Sans commission":`${item.commissionBp/100} % de commission`}</span></span>
      <span className="text-xs text-muted">Départ {formatParis(item.pickupAt)} · {item.targeted?"Diffusion ciblée":"Tout le réseau"}</span>
      <span className="break-words text-sm">{item.pickup} → {item.dropoff}</span>
      <span className={`w-fit mt-1 rounded-lg px-2.5 py-1 text-xs font-medium ${urgent(item.state)?"bg-accent-soft text-ink":"bg-brand-soft text-brand"}`}>{labels[item.state]}</span>
      {item.withdrawnLate&&item.state==="returned"&&<span className="text-xs font-semibold text-ink">Désistement tardif</span>}
      {["open","soon","expired"].includes(item.state)&&<span className="text-xs text-muted">Échéance de l’offre : {formatParis(item.expiresAt)}</span>}
      <span className="text-xs text-muted">{details[item.state]}</span>
    </Link>
  </li>)}</ul>}
  {(query.page>1||query.page*OWNER_SHARE_PAGE_SIZE<data.matched)&&<nav aria-label="Pages des partages" className="flex flex-wrap items-center justify-between gap-2">{query.page>1?<Link href={href(query.page-1)} className="inline-flex min-h-11 items-center rounded-xl border border-line bg-raised px-3 font-semibold">Précédente</Link>:<span/>}<span className="text-sm text-muted">Page {query.page}</span>{query.page*OWNER_SHARE_PAGE_SIZE<data.matched&&<Link href={href(query.page+1)} className="inline-flex min-h-11 items-center rounded-xl border border-line bg-raised px-3 font-semibold">Suivante</Link>}</nav>}
 </section>;
}
