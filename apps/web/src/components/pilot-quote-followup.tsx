import {formatEuros,formatParis} from "@relais/shared";
import Link from "next/link";
import {QUOTE_PAGE_SIZE,quoteFollowupHref,type QuoteFollowupData,type QuoteFollowupQuery,type QuoteFollowupState} from "@/lib/quotes/pilot-followup";
const labels:Record<QuoteFollowupState,string>={prepare:"Lien à créer",open:"Lien valable · envoi non vérifié",soon:"Échéance dans les 2 h",expired:"Lien expiré",revoked:"Lien révoqué",past:"Départ passé",review:"Dossier à vérifier"};
const details:Record<QuoteFollowupState,string>={prepare:"Aucun lien créé pour ce devis.",open:"La création du lien ne prouve pas sa transmission au client.",soon:"Échéance proche : vérifie la réponse et la disponibilité.",expired:"Vérifie le dossier avant de renouveler son lien.",revoked:"L’ancien lien ne permet plus d’accepter.",past:"Ne relance pas ce départ sans vérifier les dates.",review:"Vérifie le prix, le client et l’état de la réservation."};
const urgent=(s:QuoteFollowupState)=>["soon","expired","revoked","review"].includes(s);
export function PilotQuoteFollowup({data,query}:{data:QuoteFollowupData|null;query:QuoteFollowupQuery}){
 if(!data)return <p role="alert" className="rounded-2xl bg-accent-soft p-4 text-sm">Le suivi des devis est indisponible. Réessaie plus tard ; aucune conclusion n’est tirée sur les dossiers.</p>;
 const c=data.counts,preparer=c.prepare+c.expired+c.revoked+c.review,liens=c.open+c.soon,suivre=preparer+liens;
 const tabs=[["suivre","À suivre",suivre],["preparer","À préparer / vérifier",preparer],["liens","Liens valables",liens],["passes","Départs passés",c.past],["tout","Tous",suivre+c.past]] as const;
 const href=(page:number)=>quoteFollowupHref({...query,page});
 return <section className="grid gap-4">
  <div className="grid gap-3 rounded-2xl bg-ink p-4 text-surface">
   <div><p className="text-xs font-semibold uppercase tracking-wide opacity-75">Suivi des devis</p><p className="font-display text-3xl font-bold tabular-nums">{suivre}</p><p className="text-sm opacity-90">dossier(s) avant le départ</p></div>
   <div className="grid grid-cols-2 gap-3 text-sm"><div><strong className="font-display text-2xl tabular-nums">{preparer}</strong><p>À préparer / vérifier</p></div><div><strong className="font-display text-2xl tabular-nums">{c.soon}</strong><p>Échéance proche</p></div></div>
  </div>
  <p className="text-sm text-muted">Un lien créé n’est pas un devis envoyé. Aucune relance ni réservation n’est déclenchée ici. Les devis déjà acceptés se retrouvent dans les courses confirmées.</p>
  <form role="search" className="grid grid-cols-[minmax(0,1fr)_auto] gap-2"><input type="hidden" name="etat" value={query.filter}/><label htmlFor="devis-search" className="sr-only">Rechercher un devis</label><input id="devis-search" name="q" type="search" defaultValue={query.q} maxLength={80} placeholder="Référence, client, adresse…" className="min-h-12 min-w-0 rounded-xl border border-line bg-raised px-3"/><button className="min-h-12 rounded-xl bg-brand px-3 font-semibold text-brand-ink">Rechercher</button></form>
  <nav aria-label="Filtrer les devis" className="flex flex-wrap gap-2">{tabs.map(([filter,label,n])=><Link key={filter} href={quoteFollowupHref({...query,page:1,filter})} aria-current={filter===query.filter?"page":undefined} className={`inline-flex min-h-11 items-center gap-2 rounded-xl border px-3 text-sm font-semibold ${filter===query.filter?"border-brand bg-brand-soft text-brand":"border-line bg-raised"}`}>{label}<span className="tabular-nums">{n}</span></Link>)}</nav>
  <p className="text-xs text-muted">{data.matched} dossier(s) correspondant à ces critères.</p>
  {!data.items.length?<p className="rounded-xl border border-line bg-raised p-4 text-sm text-muted">Aucun devis sur cette page. Essaie un autre filtre.</p>:<ul className="grid gap-3">{data.items.map(item=><li key={item.id}>
    <Link href={`/espace/courses/${item.id}`} className="grid min-w-0 gap-2 rounded-2xl border border-line bg-raised p-4 hover:bg-sunken">
      <span className="flex flex-wrap items-baseline justify-between gap-2"><span className="min-w-0 break-words font-semibold">{item.clientName??"Client"}</span><span className="font-display font-bold tabular-nums">{item.totalCents===null?"Prix à vérifier":formatEuros(item.totalCents)}</span></span>
      <span className="text-xs text-muted">{item.reference} · Départ {formatParis(item.pickupAt)}</span>
      <span className="break-words text-sm">{item.pickup} → {item.dropoff}</span>
      <span className={`w-fit rounded-full px-3 py-1 text-xs font-semibold ${urgent(item.state)?"bg-accent-soft text-ink":"bg-brand-soft text-brand"}`}>{labels[item.state]}</span>
      {item.expiresAt&&Number.isFinite(+item.expiresAt)&&<span className="text-xs text-muted">Échéance du lien : {formatParis(item.expiresAt)}</span>}
      <span className="text-xs text-muted">{details[item.state]}</span>
      <span className="text-sm font-bold text-brand">Ouvrir le dossier →</span>
    </Link>
  </li>)}</ul>}
  {(query.page>1||query.page*QUOTE_PAGE_SIZE<data.matched)&&<nav aria-label="Pages du suivi" className="flex flex-wrap items-center justify-between gap-2">{query.page>1?<Link href={href(query.page-1)} className="inline-flex min-h-11 items-center rounded-xl border border-line bg-raised px-3 font-semibold">Précédente</Link>:<span/>}<span className="text-sm text-muted">Page {query.page}</span>{query.page*QUOTE_PAGE_SIZE<data.matched&&<Link href={href(query.page+1)} className="inline-flex min-h-11 items-center rounded-xl border border-line bg-raised px-3 font-semibold">Suivante</Link>}</nav>}
 </section>;
}
