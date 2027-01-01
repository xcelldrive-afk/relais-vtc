import {platformLabel,type RidePlatform} from "@relais/shared";
import {OPERATOR_STAGES,type OperatorStage} from "@/lib/admin-network-operator";
import {NETWORK_LINK_STATES,readNetworkLinkFilter,type NetworkLinkState} from "@/lib/admin-network-link-state";
import type {Metadata} from "next";
import Link from "next/link";
import {connection} from "next/server";
import {adminIdOrNotFound} from "@/lib/admin-guard";
import {withUser} from "@/lib/db";
import {NETWORK_KINDS,isNetworkKind,type NetworkKind} from "@/lib/admin-network-kinds";
import {NetworkAddForm,ArchiveContact,NetworkEditForm,PrepareDriverInvitation,NetworkAssistanceForm,NetworkReferrerForm,NetworkOperatorForm,NetworkDriverForm,NetworkBusinessForm} from "./form";
export const metadata:Metadata={title:"Répertoire professionnel",robots:{index:false,follow:false}};
type Row={id:string;revision:string;kind:NetworkKind;name:string;city:string;contact_name:string|null;email:string|null;phone:string|null;notes:string|null;state:"draft"|"archived";assistance_company_id:string|null;assistance_name:string|null;assistance_active:boolean|null;payment_days:number|null;margin_bp:number|null;referrer_partner_id:string|null;operator_platform:RidePlatform|null;operator_stage:OperatorStage;linked_driver_id:string|null;linked_business_org_id:string|null;network_link_state:NetworkLinkState};
const route="/admin/reseau";
const workflows:Partial<Record<NetworkKind,{href:string;label:string}>>={
 driver:{href:"/admin/chauffeurs?statut=tous",label:"Consulter les comptes chauffeurs"},
 assistance:{href:"/admin/assistance",label:"Paramétrer un assisteur opérationnel"},
 business:{href:"/admin/entreprises",label:"Vérifier et gérer les accès entreprises"},
 referrer:{href:"/espace/partenaires",label:"Gérer les apporteurs de mon espace chauffeur"},
 operator:{href:"/espace/courses/plateforme",label:"Saisir une course plateforme de mon espace chauffeur"}
};
export default async function AdminNetwork({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
 await connection();
 const admin=await adminIdOrNotFound();
 const sp=await searchParams;
 const kind=typeof sp.kind==="string"&&isNetworkKind(sp.kind)?sp.kind:"";
 const q=typeof sp.q==="string"?sp.q.trim().slice(0,100):"";
 const linkFilter=readNetworkLinkFilter(sp.integration);
 const archived=sp.state==="archived";
 const state=archived?"archived":"draft";
 const requested=typeof sp.page==="string"&&/^\d{1,5}$/.test(sp.page)?Math.max(1,Number(sp.page)):1;
 const [counts]=await withUser(admin,sql=>[sql`SELECT count(*)::int AS n FROM app.admin_network_contacts WHERE state=${state} AND (${linkFilter}='' OR network_link_state=${linkFilter}) AND (${kind}='' OR kind=${kind}) AND (${q}='' OR strpos(lower(concat_ws(' ',name,city,contact_name,email,phone)),lower(${q}))>0)`]);
 const count=Number((counts as {n:number}[])[0]?.n??0);
 const totalPages=Math.max(1,Math.ceil(count/50)),page=Math.min(requested,totalPages);
 const [raw]=await withUser(admin,sql=>[sql`SELECT n.id,n.revision,n.kind,n.name,n.city,n.contact_name,n.email,n.phone,n.notes,n.state,n.assistance_company_id,n.referrer_partner_id,n.operator_platform,n.operator_stage,n.linked_driver_id,n.linked_business_org_id,n.network_link_state,a.name AS assistance_name,a.active AS assistance_active,a.payment_days,a.margin_bp FROM app.admin_network_contacts n LEFT JOIN app.assistance_companies a ON a.id=n.assistance_company_id WHERE n.state=${state} AND (${linkFilter}='' OR n.network_link_state=${linkFilter}) AND (${kind}='' OR n.kind=${kind}) AND (${q}='' OR strpos(lower(concat_ws(' ',n.name,n.city,n.contact_name,n.email,n.phone)),lower(${q}))>0) ORDER BY n.created_at DESC,n.id DESC LIMIT 50 OFFSET ${(page-1)*50}`]);
 const rows=raw as Row[];
 const [choices]=!archived&&rows.some(r=>r.kind==='assistance'&&!r.assistance_company_id)?await withUser(admin,sql=>[sql`SELECT a.id,a.name,a.active FROM app.assistance_companies a WHERE NOT EXISTS(SELECT 1 FROM app.admin_network_contacts n WHERE n.assistance_company_id=a.id) ORDER BY a.name`]):[[]];
 const assistanceChoices=choices as {id:string;name:string;active:boolean}[];
 const needsReferrer=!archived&&rows.some(r=>r.kind==='referrer'&&!r.referrer_partner_id);
 const [owners,partners]=needsReferrer?await withUser(admin,sql=>[sql`SELECT id,company_name,city FROM app.admin_list_drivers('verified'::app.driver_status)`,sql`SELECT * FROM app.admin_network_referrer_choices()`]):[[],[]];
 const referrerOwners=owners as {id:string;company_name:string;city:string|null}[];
 const referrerPartners=partners as {partner_id:string;partner_name:string;driver_id:string;driver_name:string;active:boolean;commission_bp:number}[];
 const ids=rows.filter(r=>r.referrer_partner_id).map(r=>r.id);
 const [summaries]=ids.length?await withUser(admin,sql=>[sql`SELECT * FROM app.admin_network_referrer_summary(${ids}::uuid[])`]):[[]];
 const referrerSummary=new Map((summaries as {contact_id:string;partner_name:string;driver_name:string;active:boolean;commission_bp:number;driver_verified:boolean}[]).map(s=>[s.contact_id,s]));

 const driverIds=rows.filter(r=>r.linked_driver_id).map(r=>r.id);
 const [driverSummaries]=driverIds.length?await withUser(admin,sql=>[sql`SELECT * FROM app.admin_network_driver_summary(${driverIds}::uuid[])`]):[[]];
 const driverSummary=new Map((driverSummaries as {contact_id:string;driver_id:string;company_name:string;display_name:string;city:string|null;status:"verified"|"pending"|"suspended"}[]).map(d=>[d.contact_id,d]));
 const [availableDrivers]=!archived&&rows.some(r=>r.kind==="driver"&&!r.linked_driver_id)?await withUser(admin,sql=>[sql`SELECT d.id,d.company_name,d.display_name,d.city,d.email FROM app.admin_list_drivers('verified'::app.driver_status) d WHERE NOT EXISTS(SELECT 1 FROM app.admin_network_contacts n WHERE n.linked_driver_id=d.id)`]):[[]];
 const driverChoices=availableDrivers as {id:string;company_name:string;display_name:string;city:string|null;email:string|null}[];
 const driverStatus={verified:"Vérifié",pending:"À vérifier",suspended:"Suspendu"} as const;

 const businessIds=rows.filter(r=>r.linked_business_org_id).map(r=>r.id);
 const [businessSummaries, businessChoicesRaw]=await Promise.all([
 businessIds.length?withUser(admin,sql=>[sql`SELECT * FROM app.admin_network_business_summary(${businessIds}::uuid[])`]):Promise.resolve([[]]),
 !archived&&rows.some(r=>r.kind==="business"&&!r.linked_business_org_id)?withUser(admin,sql=>[sql`SELECT * FROM app.admin_network_business_choices()`]):Promise.resolve([[]])
 ]).then(([summary,choices])=>[summary[0],choices[0]]);
 const businessSummary=new Map((businessSummaries as {contact_id:string;org_id:string;org_name:string;siret:string|null;members:number}[]).map(o=>[o.contact_id,o]));
 const businessChoices=businessChoicesRaw as {org_id:string;org_name:string;siret:string|null;members:number}[];
 const href=(p:number)=>route+"?"+new URLSearchParams({kind,q,state,integration:linkFilter,page:String(p)});
 return <main className="mx-auto grid w-full max-w-3xl gap-5 px-5 py-7">
 <header><h1 className="text-[2rem] leading-tight">Répertoire professionnel</h1><p className="mt-2 text-muted">Ajoute et retrouve tes chauffeurs, opérateurs, apporteurs d’affaires, assisteurs et entreprises. Les fiches restent privées jusqu’à leur intégration dans le parcours concerné.</p></header>
 <details className="rounded-2xl border border-line bg-raised p-4"><summary className="min-h-11 cursor-pointer content-center font-semibold">Ajouter un professionnel</summary><NetworkAddForm/></details>
 <form method="get" action={route} className="grid gap-3 rounded-2xl border border-line bg-raised p-4">
 <label className="grid gap-1 text-sm font-medium">Recherche<input name="q" defaultValue={q} maxLength={100} placeholder="Nom, ville, contact" className="min-h-12 rounded-xl border border-line bg-surface px-3"/></label>
 <label className="grid gap-1 text-sm font-medium">Type<select name="kind" defaultValue={kind} className="min-h-12 rounded-xl border border-line bg-surface px-3"><option value="">Tous</option>{Object.entries(NETWORK_KINDS).map(([k,label])=><option value={k} key={k}>{label}</option>)}</select></label>
 <label className="grid gap-1 text-sm font-medium">État<select name="state" defaultValue={state} className="min-h-12 rounded-xl border border-line bg-surface px-3"><option value="draft">Brouillons</option><option value="archived">Archives</option></select></label>
 <label className="grid gap-1 text-sm font-medium">Rattachement métier<select name="integration" defaultValue={linkFilter} className="min-h-12 rounded-xl border border-line bg-surface px-3"><option value="">Tous</option>{Object.entries(NETWORK_LINK_STATES).map(([v,label])=><option key={v} value={v}>{label}</option>)}</select></label>
 <p className="text-xs text-muted">Les fiches opérateurs et autres contacts ne sont pas assimilées à un compte métier même si une plateforme est renseignée.</p>
 <button className="min-h-12 rounded-xl bg-brand px-4 font-semibold text-brand-ink">Filtrer</button>
 </form>
 <p role="status" className="text-sm text-muted">{count} fiche{count===1?"":"s"} · page {page}/{totalPages}</p>
 {rows.length===0?<p className="rounded-2xl border border-line p-4">Aucune fiche pour ces filtres.</p>:<ul className="grid gap-3">{rows.map(r=><li key={r.id} className="grid gap-3 rounded-2xl border border-line bg-raised p-4">
 <div><h2 className="text-lg font-semibold break-words">{r.name}</h2><p className="text-sm text-muted">{NETWORK_KINDS[r.kind]} · {r.city} · {archived?"Archivée":r.assistance_company_id?"Fiche privée · assisteur rattaché":r.referrer_partner_id?"Fiche privée · apporteur rattaché":r.linked_driver_id?"Fiche privée · compte chauffeur rattaché":r.linked_business_org_id?"Fiche privée · entreprise rattachée":r.kind==="operator"?"Fiche privée · "+OPERATOR_STAGES[r.operator_stage]:"Brouillon privé"}</p></div>
 <dl className="grid gap-1 text-sm break-words">{r.contact_name&&<div><dt className="inline font-semibold">Contact : </dt><dd className="inline">{r.contact_name}</dd></div>}{r.email&&<div><dt className="inline font-semibold">E-mail : </dt><dd className="inline">{r.email}</dd></div>}{r.phone&&<div><dt className="inline font-semibold">Téléphone : </dt><dd className="inline">{r.phone}</dd></div>}</dl>
 {r.notes&&<p className="whitespace-pre-wrap break-words text-sm">{r.notes}</p>}
 {!archived&&workflows[r.kind]&&<Link href={workflows[r.kind]!.href} className="flex min-h-11 items-center rounded-xl border border-line px-3 font-semibold">{workflows[r.kind]!.label}</Link>}
 {!archived&&<NetworkEditForm key={r.revision} record={r}/>}
 {!archived&&r.kind==="driver"&&r.email&&!r.linked_driver_id&&<PrepareDriverInvitation id={r.id}/>}
 {r.kind==="driver"&&<div className="grid gap-2 rounded-xl bg-sunken p-3 text-sm">{r.linked_driver_id?<>{driverSummary.has(r.id)?<><p>Compte : <strong>{driverSummary.get(r.id)!.company_name}</strong> · {driverSummary.get(r.id)!.display_name}</p><p>Statut réel : {driverStatus[driverSummary.get(r.id)!.status]}</p><Link className="font-semibold text-brand underline" href={`/admin/chauffeurs/${r.linked_driver_id}/pieces`}>Ouvrir les justificatifs du chauffeur</Link></>:<p>Compte rattaché ; résumé indisponible.</p>}<p>Archiver la fiche privée ne modifie pas le compte.</p></>:<p>Aucun compte chauffeur rattaché. Une fiche privée ne donne aucun droit de prendre des courses.</p>}{!archived&&<NetworkDriverForm key={r.revision} id={r.id} revision={r.revision} drivers={r.linked_driver_id?[]:driverChoices} email={r.email} linked={Boolean(r.linked_driver_id)}/>}</div>}
 {r.kind==="assistance"&&(r.assistance_company_id?<div className="rounded-xl bg-sunken p-3 text-sm"><p>Assisteur : <strong>{r.assistance_name}</strong> · {r.assistance_active?"actif":"inactif"}</p><p>Paiement à {r.payment_days} jours · marge {(r.margin_bp??0)/100} %</p><p>Archiver la fiche privée ne modifie pas l’exploitation.</p><Link href="/admin/assistance" className="font-semibold text-brand underline">Ouvrir les missions d’assistance</Link></div>:!archived&&<NetworkAssistanceForm key={r.revision} id={r.id} revision={r.revision} companies={assistanceChoices}/>)}
 {r.kind==="referrer"&&(r.referrer_partner_id?<div className="rounded-xl bg-sunken p-3 text-sm">{referrerSummary.has(r.id)?<><p>Apporteur : <strong>{referrerSummary.get(r.id)!.partner_name}</strong> · {referrerSummary.get(r.id)!.driver_name}</p><p>{referrerSummary.get(r.id)!.commission_bp/100} % · {referrerSummary.get(r.id)!.active?"Actif":"Inactif"}{!referrerSummary.get(r.id)!.driver_verified?" · Chauffeur non vérifié":""}</p></>:<p>Rattachement enregistré ; résumé indisponible.</p>}<p>Archiver la fiche privée ne modifie pas le dossier du chauffeur.</p></div>:!archived&&<NetworkReferrerForm key={r.revision} id={r.id} revision={r.revision} drivers={referrerOwners} partners={referrerPartners}/>)}

 {r.kind==="operator"&&<div className="grid gap-2 rounded-xl bg-sunken p-3 text-sm"><p>Opérateur : <strong>{OPERATOR_STAGES[r.operator_stage]}</strong> · statut déclaré</p><p>Source : {r.operator_platform?platformLabel(r.operator_platform):"Aucune source associée"}</p><p>Ce suivi ne confirme aucune intégration API ni disponibilité réelle.</p>{!archived&&<NetworkOperatorForm key={r.revision} id={r.id} revision={r.revision} platform={r.operator_platform} stage={r.operator_stage}/>}</div>}

 {r.kind==="business"&&<div className="grid gap-2 rounded-xl bg-sunken p-3 text-sm">{r.linked_business_org_id?<>{businessSummary.has(r.id)?<><p>Entreprise : <strong>{businessSummary.get(r.id)!.org_name}</strong></p><p>{businessSummary.get(r.id)!.siret?"SIRET "+businessSummary.get(r.id)!.siret:"SIRET non renseigné"} · {businessSummary.get(r.id)!.members} accès existants</p></>:<p>Entreprise rattachée ; résumé indisponible.</p>}<p>Archiver la fiche privée ne modifie pas les accès.</p></>:<p>Aucune entreprise ouverte rattachée à cette fiche. Créer une fiche ne donne pas accès à l’espace entreprise.</p>}{!archived&&<NetworkBusinessForm key={r.revision} id={r.id} revision={r.revision} companies={r.linked_business_org_id?[]:businessChoices} linked={Boolean(r.linked_business_org_id)}/>}</div>}
 <ArchiveContact id={r.id} archived={archived}/>
 </li>)}</ul>}
 <nav aria-label="Pagination" className="flex flex-wrap gap-3">{page>1&&<Link className="flex min-h-11 items-center rounded-xl border border-line px-3" href={href(page-1)}>Précédente</Link>}{page<totalPages&&<Link className="flex min-h-11 items-center rounded-xl border border-line px-3" href={href(page+1)}>Suivante</Link>}</nav>
 </main>;
}
