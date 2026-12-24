import type { Metadata } from "next";
import { RelaisLoader } from "@/components/relais-mark";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { checkOfferAgenda, offerFeed, offerFeedQuery, type OfferFeedQuery } from "@/lib/dispatch/offer-agenda";
import { isDriverPilot } from "@/lib/pilot-config";
import { withUser } from "@/lib/db";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { SHARE_MESSAGES } from "@/lib/share-messages";
import { listMyOffers } from "@/lib/sharing/shares";
import { OfferCard } from "./offer-card";

export const metadata: Metadata = { title: "Courses proposées" };
const views = [["all","Toutes"],["targeted","Pour toi"],["clear","Sans conflit détecté"]] as const;
const sorts = [["priority","Priorité conseillée"],["net","Revenu le plus élevé"],["pickup","Départ le plus proche"],["expiry","Expire en premier"]] as const;
const href = (view:OfferFeedQuery["view"],sort:OfferFeedQuery["sort"]) => `/espace/propositions?vue=${view}&tri=${sort}`;

async function Offers({query}:{query:OfferFeedQuery}) {
  await connection();
  const driverId=await driverIdOrRedirect();
  const [rows]=await withUser(driverId,(sql)=>[sql`SELECT status FROM app.drivers WHERE id = ${driverId}`]);
  if ((rows as {status:string}[])[0]?.status!=="verified") return <p className="rounded-2xl bg-accent-soft p-4">{SHARE_MESSAGES.not_verified}</p>;
  const offers=await listMyOffers(driverId);
  const agenda=isDriverPilot(process.env)?await checkOfferAgenda(driverId,offers):new Map();
  const now=new Date();
  const {counts,items}=offerFeed(offers,agenda,now,query);
  return <>
    <nav aria-label="Filtrer les offres" className="grid grid-cols-3 gap-2">
      {views.map(([key,label])=><Link aria-current={key===query.view?"page":undefined} key={key} href={href(key,query.sort)} className={`relais-action grid min-h-20 content-center gap-1 rounded-2xl border px-3 py-3 ${key===query.view?"border-brand bg-brand-soft text-brand":"border-line bg-raised"}`}><strong className="font-display text-2xl tabular-nums">{counts[key]}</strong><span className="text-xs font-semibold">{label}</span></Link>)}
    </nav>
    <form method="get" className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="vue" value={query.view}/>
      <label className="grid min-w-0 flex-1 gap-1 text-xs font-bold text-muted">Trier les offres<select name="tri" defaultValue={query.sort} className="min-h-11 w-full rounded-xl border border-line bg-raised px-3 text-sm text-ink">{sorts.map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
      <button type="submit" className="min-h-11 rounded-xl border border-line bg-raised px-4 font-semibold text-brand">Appliquer</button>
    </form>
    {items.length===0?<div className="rounded-2xl border border-hairline bg-raised p-5"><p className="font-semibold">{counts.all?"Aucune offre pour ce filtre.":"Aucune course proposée pour l’instant."}</p>{counts.all>0&&<Link href={href("all",query.sort)} className="mt-2 inline-flex min-h-11 items-center font-semibold text-brand underline">Voir toutes les offres</Link>}</div>:<ul className="grid gap-4">{items.map(item=><OfferCard key={item.offer.shareId} item={item} now={now}/>)}</ul>}
    <p className="text-xs text-muted">Le montant affiché déduit les frais de plateforme et la commission de partage éventuelle. Il ne représente pas un bénéfice net ou un versement effectué. Les offres peuvent expirer ou être prises par un collègue.</p>
  </>;
}

export default async function OffersPage({searchParams}:{searchParams:Promise<{vue?:string|string[];tri?:string|string[]}>}) {
  const query=offerFeedQuery(await searchParams);
  return <main className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 py-8 sm:px-5">
    <header className="relais-reveal rounded-[1.75rem] bg-deep p-6 text-sand sm:p-8">
      <p className="text-xs font-bold uppercase tracking-widest text-mint">Réseau Relais VTC</p>
      <h1 className="mt-2 font-display text-3xl font-bold sm:text-4xl">Courses proposées</h1>
      <p className="mt-2 leading-relaxed text-mist">Choisis les courses adaptées à ton planning. Le client reste rattaché au chauffeur qui partage la course.</p>
    </header>
    {isDriverPilot(process.env)&&<Link href="/espace/propositions/partages" className="relais-action flex min-h-12 items-center justify-between rounded-xl bg-brand px-4 font-semibold text-brand-ink">Suivre mes courses confiées <span aria-hidden="true">→</span></Link>}
    {isDriverPilot(process.env)&&<Link href="/espace/propositions/comparaison" className="relais-action flex min-h-12 items-center justify-between rounded-xl border border-line bg-raised px-4 font-semibold text-brand">Demandes de prix réseau <span aria-hidden="true">→</span></Link>}
    <Suspense fallback={<RelaisLoader label="Chargement des offres…" className="rounded-2xl bg-raised p-5" />}><Offers query={query}/></Suspense>
  </main>;
}
