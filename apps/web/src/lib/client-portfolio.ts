import "server-only";
import { withUser } from "@/lib/db";
import type { LinkStatus } from "@/lib/client-links";
import {DEFAULT_PORTFOLIO_FILTERS,parsePortfolioFilters,portfolioBounds,type PortfolioFilters} from "./client-portfolio-filters";

const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const PORTFOLIO_PAGE_SIZE=50;
export function parsePortfolioPage(value:unknown){
  return typeof value==="string"&&/^[1-9][0-9]{0,3}$/.test(value)?Number(value):1;
}
type Summary={clients:number;completed:number;gross_cents:number|string;commission_cents:number|string};
type Item={id:string;full_name:string;phone:string|null;email:string|null;company:string|null;rides:number;completed:number;gross_cents:number|string;commission_cents:number|string;link_status:LinkStatus};
type Result={summary:Summary;matched:number;items:Item[]};

/** Le CA est le volume TTC des courses terminées, jamais une preuve d'encaissement.
 * Les commissions sont les écritures du registre test du chauffeur, pas des virements.
 * Agrégations indépendantes : plusieurs écritures d'une course ne multiplient pas son prix. */
export async function getClientPortfolio(driverId:string,search="",page=1,clientId?:string,filters:PortfolioFilters=DEFAULT_PORTFOLIO_FILTERS,now:Date=new Date()){
  if(clientId!==undefined&&!UUID.test(clientId))throw new Error("Client introuvable");
  const q=search.trim().slice(0,80);
  const pattern=q?"%"+q.replace(/[\\%_]/g,c=>"\\"+c)+"%":null;
  const f=parsePortfolioFilters({periode:filters.period,tri:filters.sort,compte:filters.account});
  const {from,until}=portfolioBounds(f,now);
  const offset=(parsePortfolioPage(String(page))-1)*PORTFOLIO_PAGE_SIZE;
  const [rows]=await withUser(driverId,sql=>[sql`
    WITH owned AS MATERIALIZED (
      SELECT id,full_name,phone,email,company FROM app.clients
      WHERE owner_driver_id = ${driverId} AND (${clientId??null}::uuid IS NULL OR id=${clientId??null}::uuid)
    ), rides AS (
      SELECT b.client_id, count(*) FILTER(WHERE b.status<>'cancelled') AS rides,
        count(*) FILTER(WHERE b.status = 'completed') AS completed,
        coalesce(sum(pv.total_cents + coalesce(b.waiting_billed_cents,0)) FILTER(WHERE b.status = 'completed'),0) AS gross_cents
      FROM app.bookings b JOIN owned c ON c.id=b.client_id
      LEFT JOIN app.price_versions pv ON pv.id=b.price_version_id
      WHERE b.owner_driver_id=${driverId}
        AND (${from}::date IS NULL OR b.pickup_at >= (${from}::date::timestamp AT TIME ZONE 'Europe/Paris'))
        AND (${until}::date IS NULL OR b.pickup_at < (${until}::date::timestamp AT TIME ZONE 'Europe/Paris'))
      GROUP BY b.client_id
    ), commissions AS (
      SELECT b.client_id, coalesce(-sum(e.amount_cents),0) AS commission_cents
      FROM app.bookings b JOIN owned c ON c.id=b.client_id
      JOIN app.ledger_transactions tx ON tx.booking_id=b.id AND tx.test_mode
      JOIN app.ledger_entries e ON e.transaction_id=tx.id
      JOIN app.ledger_accounts a ON a.id=e.account_id AND a.kind='sharer_commission' AND a.owner_id=${driverId}
      WHERE b.owner_driver_id=${driverId} AND b.status = 'completed'
        AND (${from}::date IS NULL OR b.pickup_at >= (${from}::date::timestamp AT TIME ZONE 'Europe/Paris'))
        AND (${until}::date IS NULL OR b.pickup_at < (${until}::date::timestamp AT TIME ZONE 'Europe/Paris'))
      GROUP BY b.client_id
    ), combined AS MATERIALIZED (
      SELECT c.*,coalesce(r.rides,0) AS rides,coalesce(r.completed,0) AS completed,
        coalesce(r.gross_cents,0) AS gross_cents,coalesce(k.commission_cents,0) AS commission_cents
      FROM owned c LEFT JOIN rides r ON r.client_id=c.id LEFT JOIN commissions k ON k.client_id=c.id
    ), searched AS MATERIALIZED (
      SELECT *, CASE WHEN ${f.account}::text <> 'tout' THEN app.driver_client_link_state(id) ELSE NULL END AS link_status
      FROM combined WHERE ${pattern}::text IS NULL OR full_name ILIKE ${pattern} OR phone ILIKE ${pattern} OR email ILIKE ${pattern} OR company ILIKE ${pattern}
    ), filtered AS MATERIALIZED (
      SELECT * FROM searched WHERE CASE ${f.account}::text
        WHEN 'rattaches' THEN link_status = 'linked'
        WHEN 'invites' THEN link_status = 'invited'
        WHEN 'crm' THEN link_status IN ('unlinked','no_contact','no_email')
        ELSE true END
    ), ranked AS (
      SELECT *,row_number() OVER (ORDER BY
        CASE WHEN ${f.sort}::text = 'ca' THEN gross_cents END DESC NULLS LAST,
        CASE WHEN ${f.sort}::text = 'commissions' THEN commission_cents END DESC NULLS LAST,
        CASE WHEN ${f.sort}::text = 'courses' THEN completed END DESC NULLS LAST,
        lower(full_name),id) AS rank
      FROM filtered
    ), selected AS (
      SELECT * FROM ranked ORDER BY rank LIMIT ${PORTFOLIO_PAGE_SIZE} OFFSET ${offset}
    )
    SELECT jsonb_build_object(
      'summary',(SELECT jsonb_build_object('clients',count(*),'completed',coalesce(sum(completed),0),'gross_cents',coalesce(sum(gross_cents),0),'commission_cents',coalesce(sum(commission_cents),0)) FROM combined),
      'matched',(SELECT count(*) FROM filtered),
      'items',coalesce((SELECT jsonb_agg((to_jsonb(s)-'rank') || jsonb_build_object('link_status',coalesce(s.link_status,app.driver_client_link_state(s.id))) ORDER BY s.rank) FROM selected s),'[]'::jsonb)
    ) AS data
  `]);
  const data=(rows as {data:Result}[])[0]?.data;
  if(!data)throw new Error("Portefeuille indisponible");
  return {summary:{clients:Number(data.summary.clients),completed:Number(data.summary.completed),grossCents:Number(data.summary.gross_cents),commissionCents:Number(data.summary.commission_cents)},matched:Number(data.matched),items:data.items.map(r=>({
    id:r.id,fullName:r.full_name,phone:r.phone,email:r.email,company:r.company,rides:Number(r.rides),completed:Number(r.completed),grossCents:Number(r.gross_cents),commissionCents:Number(r.commission_cents),linkStatus:r.link_status
  }))};
}
