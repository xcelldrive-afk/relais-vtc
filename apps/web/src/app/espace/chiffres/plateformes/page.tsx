import { formatEuros, platformLabel } from "@relais/shared";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { Back, btn } from "@/components/ui";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { hasFullApp } from "@/lib/pilot-config";
import { lastMonths } from "@/lib/stats";
import { parsePlatformRevenueMonth, readPlatformRevenue, type PlatformRevenueTotals } from "@/lib/platform-revenue";

export const metadata:Metadata={title:"Relevé des plateformes · Relais VTC",robots:{index:false,follow:false}};
const monthLabel=(m:string)=>new Intl.DateTimeFormat("fr-FR",{month:"long",year:"numeric",timeZone:"UTC"}).format(new Date(m+"-15T12:00:00Z"));
const amountLabel=(r:PlatformRevenueTotals)=>r.netCents===null?"Incomplet":formatEuros(r.netCents);
const tile="rounded-2xl border border-line bg-raised p-4";
type Search={mois?:string|string[]};

export default async function PlatformRevenuePage({searchParams}:{searchParams:Promise<Search>}){
 await connection();if(!hasFullApp(process.env))notFound();
 const driverId=await driverIdOrRedirect(),sp=await searchParams,now=new Date();
 const month=parsePlatformRevenueMonth(sp.mois,now);
 const report=month?await readPlatformRevenue(driverId,month,now).catch(()=>null):null;
 const totals=report?.totals;
 return <main className="mx-auto grid w-full max-w-5xl min-w-0 gap-5 px-4 py-8 sm:px-6">
  <Back href="/espace/chiffres">Mes chiffres</Back>
  <header className="grid gap-2"><h1 className="text-[2rem] leading-tight sm:text-[2.5rem]">Mes plateformes</h1><p className="max-w-prose text-muted">Le relevé des courses reçues sur tes propres comptes de plateformes, classées par opérateur et par mois de prise en charge.</p></header>
  <form method="get" className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-end">
   <div className="grid grow gap-2"><label className="text-sm font-semibold" htmlFor="mois">Mois de prise en charge (heure de Paris)</label><select className="min-h-12 rounded-xl border border-line bg-raised px-3 text-base" id="mois" name="mois" defaultValue={month??""}>
    {!month&&<option value="" disabled>Choisir un mois valide</option>}
    {[...lastMonths(now)].reverse().map(m=><option key={m} value={m}>{monthLabel(m)}</option>)}
   </select></div>
   <button type="submit" className={btn.primary}>Afficher</button>
  </form>
  {!month?<p role="alert" className={tile}>Mois invalide. Choisis une période parmi les douze derniers mois.</p>:!report||!totals?<p role="alert" className={tile}>Relevé momentanément indisponible. Réessaie plus tard.</p>:<>
   <section aria-label="Résumé du mois" className="grid grid-cols-2 gap-3 md:grid-cols-4">
    <div className={tile}><p className="text-sm text-muted">Terminées</p><p className="font-display text-3xl font-semibold tabular-nums">{totals.completed}</p></div>
    <div className={tile}><p className="text-sm text-muted">Non clôturées</p><p className="font-display text-3xl font-semibold tabular-nums">{totals.open}</p><p className="text-xs text-muted">Brouillons inclus</p></div>
    <div className={tile}><p className="text-sm text-muted">Annulées / no-show</p><p className="font-display text-3xl font-semibold tabular-nums">{totals.cancelled} / {totals.noShow}</p></div>
    <div className={tile}><p className="text-sm text-muted">NET de base enregistré</p><p className="break-words font-display text-2xl font-semibold tabular-nums">{amountLabel(totals)}</p><p className="text-xs text-muted">Courses terminées uniquement</p></div>
   </section>
   {totals.missingAmount>0&&<p role="alert" className="rounded-2xl bg-accent-soft p-4">{totals.missingAmount} course(s) terminée(s) n’ont pas de montant valide. Le total est incomplet, et le fichier CSV le signale.</p>}
   {report.rows.length===0?<p className={tile}>Aucune course de plateforme enregistrée pour ce mois.</p>:<section className="grid gap-3">
    <h2 className="font-display text-xl font-bold">Détail par opérateur</h2>
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{report.rows.map(r=><article key={r.platform} className={tile+" grid gap-3"}>
     <h3 className="break-words font-semibold text-brand">{platformLabel(r.platform)}</h3>
     <p className="font-display text-2xl font-semibold tabular-nums">{amountLabel(r)}</p>
     <dl className="grid grid-cols-2 gap-2 text-sm"><div><dt className="text-muted">Terminées</dt><dd className="font-semibold">{r.completed}</dd></div><div><dt className="text-muted">Non clôturées</dt><dd className="font-semibold">{r.open}</dd></div><div><dt className="text-muted">Annulées</dt><dd className="font-semibold">{r.cancelled}</dd></div><div><dt className="text-muted">No-show</dt><dd className="font-semibold">{r.noShow}</dd></div></dl>
     {r.missingAmount>0&&<p className="text-xs font-semibold">{r.missingAmount} montant(s) absent(s) ou invalide(s).</p>}
    </article>)}</div>
   </section>}
   <Link href={"/espace/chiffres/plateformes/export?mois="+encodeURIComponent(month)} className={btn.secondary}>Télécharger le CSV du mois</Link>
  </>}
  <p className="rounded-2xl border border-line bg-sunken p-4 text-sm leading-relaxed text-muted">Le NET présenté est le montant de base saisi sur les dossiers terminés détenus par ton compte. Les montants des courses non clôturées, annulées ou des no-shows ne sont pas inclus. Aucun encaissement confirmé, aucune déduction de frais, de commissions de partage ou d’attente supplémentaire. Ce relevé n’est pas une comptabilité ni un rapprochement bancaire.</p>
 </main>;
}
