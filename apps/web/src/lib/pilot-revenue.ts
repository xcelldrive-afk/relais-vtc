import "server-only";
import {withUser} from "@/lib/db";
import {lastMonths} from "@/lib/stats";
import {shiftMonth} from "@/lib/documents/list";

export type PilotRevenueMonth={
 month:string;driven:number;sharedOut:number;driverCents:number;sharerCents:number;
 driverBookings:number;sharerBookings:number;invoiceCents:number;invoiceCount:number;
};
const int=(v:unknown,nonnegative=false)=>{
 if((typeof v!=="number"&&typeof v!=="string")||(typeof v==="string"&&!/^-?\d+$/.test(v)))throw Error("Indicateur indisponible");
 const n=Number(v);
 if(!Number.isSafeInteger(n)||(nonnegative&&n<0))throw Error("Indicateur indisponible");
 return n;
};
const empty=(month:string):PilotRevenueMonth=>({month,driven:0,sharedOut:0,driverCents:0,sharerCents:0,driverBookings:0,sharerBookings:0,invoiceCents:0,invoiceCount:0});

/** Une lecture seule sous RLS. Le registre de test n'est jamais assimilé à un paiement.
 * Les courses et écritures sont ventilées par date prévue de prise en charge ; les factures par émission.
 * Les 3 agrégations sont indépendantes pour éviter tout double comptage. */
export async function getPilotRevenueReport(driverId:string,now:Date=new Date()):Promise<PilotRevenueMonth[]>{
 const months=lastMonths(now),from=months[0]+"-01",until=shiftMonth(months.at(-1)!,1)+"-01";
 const [rides,ledger,docs]=await withUser(driverId,sql=>[
  sql`SELECT to_char(b.pickup_at AT TIME ZONE 'Europe/Paris','YYYY-MM') AS month,
     count(*) FILTER(WHERE COALESCE(b.assigned_driver_id,b.owner_driver_id)=${driverId}) AS driven,
     count(*) FILTER(WHERE b.owner_driver_id=${driverId} AND b.assigned_driver_id IS NOT NULL AND b.assigned_driver_id<>b.owner_driver_id) AS shared_out
   FROM app.bookings b WHERE (b.owner_driver_id=${driverId} OR b.assigned_driver_id=${driverId})
     AND b.status = 'completed' AND b.pickup_at >= (${from}::date::timestamp AT TIME ZONE 'Europe/Paris')
     AND b.pickup_at < (${until}::date::timestamp AT TIME ZONE 'Europe/Paris') GROUP BY 1`,
  sql`SELECT to_char(b.pickup_at AT TIME ZONE 'Europe/Paris','YYYY-MM') AS month,
     coalesce(-sum(e.amount_cents) FILTER(WHERE a.kind='driver_earnings'),0) AS driver_cents,
     coalesce(-sum(e.amount_cents) FILTER(WHERE a.kind='sharer_commission'),0) AS sharer_cents,
     count(DISTINCT b.id) FILTER(WHERE a.kind='driver_earnings') AS driver_bookings,
     count(DISTINCT b.id) FILTER(WHERE a.kind='sharer_commission') AS sharer_bookings
   FROM app.ledger_accounts a JOIN app.ledger_entries e ON e.account_id=a.id
     JOIN app.ledger_transactions tx ON tx.id=e.transaction_id AND tx.test_mode
     JOIN app.bookings b ON b.id=tx.booking_id
   WHERE a.owner_id=${driverId} AND a.kind IN ('driver_earnings','sharer_commission')
     AND (b.owner_driver_id=${driverId} OR b.assigned_driver_id=${driverId}) AND b.status IN ('completed','no_show')
     AND b.pickup_at >= (${from}::date::timestamp AT TIME ZONE 'Europe/Paris')
     AND b.pickup_at < (${until}::date::timestamp AT TIME ZONE 'Europe/Paris') GROUP BY 1`,
  sql`SELECT to_char(d.issued_at AT TIME ZONE 'Europe/Paris','YYYY-MM') AS month,
     CASE WHEN count(*) = count(d.amount_cents) THEN coalesce(sum(d.amount_cents),0) ELSE NULL END AS invoice_cents,count(*) AS invoice_count
   FROM app.documents d WHERE d.issuer_driver_id=${driverId} AND d.kind='facture' AND d.test_mode
     AND d.issued_at >= (${from}::date::timestamp AT TIME ZONE 'Europe/Paris')
     AND d.issued_at < (${until}::date::timestamp AT TIME ZONE 'Europe/Paris') GROUP BY 1`,
 ]);
 const byMonth=new Map(months.map(m=>[m,empty(m)]));
 const apply=(rows:unknown,mapper:(row:Record<string,unknown>)=>Partial<PilotRevenueMonth>)=>{
  if(!Array.isArray(rows))throw Error("Lecture indisponible");
  const seen=new Set<string>();
  for(const r of rows as Record<string,unknown>[]){
   const month=typeof r.month==="string"?r.month:"";
   const target=byMonth.get(month);
   if(!target||seen.has(month))throw Error("Période incohérente");
   seen.add(month);
   Object.assign(target,mapper(r));
  }
 };
 apply(rides,r=>({driven:int(r.driven,true),sharedOut:int(r.shared_out,true)}));
 apply(ledger,r=>({driverCents:int(r.driver_cents),sharerCents:int(r.sharer_cents),driverBookings:int(r.driver_bookings,true),sharerBookings:int(r.sharer_bookings,true)}));
 apply(docs,r=>({invoiceCents:int(r.invoice_cents),invoiceCount:int(r.invoice_count,true)}));
 return [...byMonth.values()];
}
const decimal=(cents:number)=>{
 const n=int(cents),abs=Math.abs(n);
 return (n<0?"-":"")+Math.floor(abs/100)+","+String(abs%100).padStart(2,"0");
};
/** Valeurs numériques et libellés fixes uniquement : aucune coordonnée ni cellule de texte libre. */
export function buildPilotRevenueCsv(report:readonly PilotRevenueMonth[]):string{
 const head="Mois (Paris);Courses terminées conduites;Courses terminées confiées;Registre conduite test (EUR);Registre commissions test (EUR);Dossiers conduite avec écriture test;Dossiers commission avec écriture test;Factures test (EUR TTC);Nombre factures test;Mention";
 const rows=report.map(r=>{
  if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(r.month))throw Error("Mois invalide");
  return [r.month,int(r.driven,true),int(r.sharedOut,true),decimal(r.driverCents),decimal(r.sharerCents),
   int(r.driverBookings,true),int(r.sharerBookings,true),decimal(r.invoiceCents),int(r.invoiceCount,true),
   "Aucun encaissement confirmé - récapitulatif de test non comptable"].join(";");
 });
 return "\uFEFF"+[head,...rows].join("\r\n")+"\r\n";
}
