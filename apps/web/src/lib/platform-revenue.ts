import "server-only";
import { isRidePlatform, platformLabel, RIDE_PLATFORMS, type RidePlatform } from "@relais/shared";
import { withUser } from "@/lib/db";
import { lastMonths } from "@/lib/stats";
import { shiftMonth } from "@/lib/documents/list";

export type PlatformRevenueTotals = { completed:number; open:number; cancelled:number; noShow:number; missingAmount:number; netCents:number|null };
export type PlatformRevenueRow = PlatformRevenueTotals & { platform:RidePlatform };
export type PlatformRevenueReport = { month:string; rows:PlatformRevenueRow[]; totals:PlatformRevenueTotals };

export function parsePlatformRevenueMonth(value:unknown,now:Date=new Date()):string|null {
 const months=lastMonths(now);
 if(value===undefined)return months.at(-1)!;
 return typeof value==="string"&&months.includes(value)?value:null;
}

const unavailable=()=>Error("Relevé indisponible");
function amount(value:unknown):number{
 if((typeof value!=="number"&&typeof value!=="string")||(typeof value==="string"&&!/^\d+$/.test(value)))throw unavailable();
 const n=Number(value);if(!Number.isSafeInteger(n)||n<0)throw unavailable();return n;
}
const plus=(a:number,b:number)=>amount(a+b);
const zero=():PlatformRevenueTotals=>({completed:0,open:0,cancelled:0,noShow:0,missingAmount:0,netCents:0});

/** Montants NET de base enregistrés sur les dossiers détenus, jamais des fonds encaissés. */
export async function readPlatformRevenue(driverId:string,month:string,now:Date=new Date()):Promise<PlatformRevenueReport>{
 if(typeof month!=="string"||parsePlatformRevenueMonth(month,now)!==month)throw Error("Mois invalide");
 const from=month+"-01",until=shiftMonth(month,1)+"-01";
 const [raw]=await withUser(driverId,sql=>[
  sql`SELECT b.platform::text AS platform,
       count(*) FILTER (WHERE b.status = 'completed') AS completed,
       count(*) FILTER (WHERE b.status NOT IN ('completed','cancelled','no_show')) AS open,
       count(*) FILTER (WHERE b.status = 'cancelled') AS cancelled,
       count(*) FILTER (WHERE b.status = 'no_show') AS no_show,
       count(*) FILTER (WHERE b.status = 'completed' AND (pv.total_cents IS NULL OR pv.total_cents <= 0)) AS missing_amount,
       coalesce(sum(pv.total_cents) FILTER (WHERE b.status = 'completed' AND pv.total_cents > 0),0) AS net_cents
      FROM app.bookings b
      LEFT JOIN app.price_versions pv ON pv.id=b.price_version_id AND pv.booking_id=b.id
      WHERE b.owner_driver_id = ${driverId} AND b.source = 'platform' AND b.platform IS NOT NULL
       AND b.pickup_at >= (${from}::date::timestamp AT TIME ZONE 'Europe/Paris')
       AND b.pickup_at < (${until}::date::timestamp AT TIME ZONE 'Europe/Paris')
      GROUP BY b.platform`,
 ]);
 if(!Array.isArray(raw))throw unavailable();
 const totals=zero(),seen=new Set<RidePlatform>(),rows:PlatformRevenueRow[]=[];
 for(const rawRow of raw){
  if(!rawRow||typeof rawRow!=="object")throw unavailable();
  const r=rawRow as Record<string,unknown>,platform=r.platform;
  if(!isRidePlatform(platform)||seen.has(platform))throw unavailable();
  seen.add(platform);
  const completed=amount(r.completed),open=amount(r.open),cancelled=amount(r.cancelled),noShow=amount(r.no_show),
    missingAmount=amount(r.missing_amount),net=amount(r.net_cents);
  if(missingAmount>completed||((completed-missingAmount===0)!==(net===0)))throw unavailable();
  if(plus(plus(completed,open),plus(cancelled,noShow))===0)throw unavailable();
  const netCents=missingAmount>0?null:net;
  rows.push({platform,completed,open,cancelled,noShow,missingAmount,netCents});
  totals.completed=plus(totals.completed,completed);totals.open=plus(totals.open,open);
  totals.cancelled=plus(totals.cancelled,cancelled);totals.noShow=plus(totals.noShow,noShow);
  totals.missingAmount=plus(totals.missingAmount,missingAmount);
  totals.netCents=totals.netCents===null||netCents===null?null:plus(totals.netCents,netCents);
 }
 const order=new Map<RidePlatform,number>(RIDE_PLATFORMS.map((p,i)=>[p.id,i]));
 rows.sort((a,b)=>order.get(a.platform)!-order.get(b.platform)!);
 return {month,rows,totals};
}
function decimal(cents:number|null):string{
 if(cents===null)return "INCOMPLET";
 const n=amount(cents);
 return Math.floor(n/100)+","+String(n%100).padStart(2,"0");
}
/** Colonnes fixes, aucun identifiant, adresse, client ou référence externe. */
export function buildPlatformRevenueCsv(report:PlatformRevenueReport):string{
 if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(report.month))throw unavailable();
 const head="Mois (Paris);Plateforme;Terminees;Non cloturees;Annulees;No-show;Montants absents;NET de base enregistre (EUR);Mention";
 const line=(label:string,r:PlatformRevenueTotals)=>[report.month,label,amount(r.completed),amount(r.open),amount(r.cancelled),amount(r.noShow),amount(r.missingAmount),decimal(r.netCents),"Aucun encaissement confirmé - récapitulatif non comptable"].join(";");
 const rows=report.rows.map(r=>{if(!isRidePlatform(r.platform))throw unavailable();return line(platformLabel(r.platform),r);});
 return "\uFEFF"+[head,...rows,line("TOTAL",report.totals)].join("\r\n")+"\r\n";
}
