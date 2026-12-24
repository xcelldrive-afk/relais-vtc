import {formatParis} from "@relais/shared";
import Link from "next/link";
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
  <div className="grid gap-3 rounded-2xl bg-ink p-4 text-surface">
   <div><p className="text-xs font-semibold uppercase tracking-wide opacity-75">Suivi de mes partages</p><p className="font-display text-3xl font-bold tabular-nums">{suivre}</p><p className="text-sm opacity-90">dossier(s) à suivre</p></div>
   <div className="grid grid-cols-2 gap-3 text-sm"><div><strong className="font-display text-2xl tabular-nums">{reprendre}</strong><p>À reprendre / vérifier</p></div><div><strong className="font-display text-2xl tabular-nums">{c.assigned}</strong><p>Attribuées</p></div></div>
  </div>
  <p className="text-sm text-muted">Un dossier par course, dernière offre active ou dernière proposition. Une offre en attente ne réserve pas un collègue. Les commissions sont les taux de partage enregistrés, pas des versements.</p>
  <form role="search" className="grid grid-cols-[minmax(0,1fr)_auto] gap-2"><input type="hidden" name="etat" value={query.filter}/><label htmlFor="partage-search" className="sr-only">Rechercher un partage</label><input id="partage-search" name="q" type="search" defaultValue={query.q} maxLength={80} placeholder="Référence, adresse…" className="min-h-12 min-w-0 rounded-xl border border-line bg-raised px-3"/><button className="min-h-12 rounded-xl bg-brand px-3 font-semibold text-brand-ink">Rechercher</button></form>
  <nav aria-label="Filtrer les partages" className="flex flex-wrap gap-2">{tabs.map(([filter,label,n])=><Link key={filter} href={ownerSharesHref({...query,page:1,filter})} aria-current={filter===query.filter?"page":undefined} className={`inline-flex min-h-11 items-center gap-2 rounded-xl border px-3 text-sm font-semibold ${filter===query.filter?"border-brand bg-brand-soft text-brand":"border-line bg-raised"}`}>{label}<span className="tabular-nums">{n}</span></Link>)}</nav>
  <p className="text-xs text-muted">{data.matched} dossier(s) correspondant à ces critères.</p>
  {!data.items.length?<p className="rounded-xl border border-line bg-raised p-4 text-sm text-muted">Aucun partage sur cette page. Essaie un autre filtre.</p>:<ul className="grid gap-3">{data.items.map(item=><li key={item.id}>
    <Link href={`/espace/courses/${item.id}`} className="grid min-w-0 gap-2 rounded-2xl border border-line bg-raised p-4 hover:bg-sunken">
      <span className="flex flex-wrap items-baseline justify-between gap-2"><span className="font-semibold">{item.reference}</span><span className="text-sm font-bold tabular-nums">{item.commissionBp===0?"Sans commission":`${item.commissionBp/100} % de commission`}</span></span>
      <span className="text-xs text-muted">Départ {formatParis(item.pickupAt)} · {item.targeted?"Diffusion ciblée":"Tout le réseau"}</span>
      <span className="break-words text-sm">{item.pickup} → {item.dropoff}</span>
      <span className={`w-fit rounded-full px-3 py-1 text-xs font-semibold ${urgent(item.state)?"bg-accent-soft text-ink":"bg-brand-soft text-brand"}`}>{labels[item.state]}</span>
      {item.withdrawnLate&&item.state==="returned"&&<span className="text-xs font-semibold text-ink">Désistement tardif</span>}
      {["open","soon","expired"].includes(item.state)&&<span className="text-xs text-muted">Échéance de l’offre : {formatParis(item.expiresAt)}</span>}
      <span className="text-xs text-muted">{details[item.state]}</span>
      <span className="text-sm font-bold text-brand">Ouvrir le dossier →</span>
    </Link>
  </li>)}</ul>}
  {(query.page>1||query.page*OWNER_SHARE_PAGE_SIZE<data.matched)&&<nav aria-label="Pages des partages" className="flex flex-wrap items-center justify-between gap-2">{query.page>1?<Link href={href(query.page-1)} className="inline-flex min-h-11 items-center rounded-xl border border-line bg-raised px-3 font-semibold">Précédente</Link>:<span/>}<span className="text-sm text-muted">Page {query.page}</span>{query.page*OWNER_SHARE_PAGE_SIZE<data.matched&&<Link href={href(query.page+1)} className="inline-flex min-h-11 items-center rounded-xl border border-line bg-raised px-3 font-semibold">Suivante</Link>}</nav>}
 </section>;
}
