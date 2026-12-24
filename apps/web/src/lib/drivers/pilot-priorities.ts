import "server-only";
import {withUser} from "@/lib/db";

export type PilotDriverPriority={id:string;reference:string;pickupAt:Date;category:"overdue"|"network"};
export type PilotDriverPriorities={total:number;items:PilotDriverPriority[]};

/** Lecture seule : une heure dépassée signale une vérification, jamais un retard
 * avéré. Une demande réseau non attribuée n'est pas une course à conduire. */
export async function getPilotDriverPriorities(driverId:string,now:Date):Promise<PilotDriverPriorities>{
 const nowIso=now.toISOString();
 const [rows]=await withUser(driverId,sql=>[sql`
  WITH candidates AS (
    SELECT b.id,b.reference,b.pickup_at,
      CASE WHEN b.status='confirmed' AND b.assigned_driver_id IS NULL
          AND app.booking_network_requested(b.id) IS TRUE THEN 'network'
        WHEN b.pickup_at < ${nowIso}::timestamptz AND
          (b.assigned_driver_id IS NOT NULL OR app.booking_network_requested(b.id) IS FALSE) THEN 'overdue'
        ELSE NULL END AS category
    FROM app.bookings b
    WHERE b.status IN ('confirmed','accepted') AND
      (b.assigned_driver_id = ${driverId}::uuid OR
       (b.assigned_driver_id IS NULL AND b.owner_driver_id = ${driverId}::uuid))
  )
  SELECT id,reference,pickup_at,category,count(*) OVER () AS total
  FROM candidates WHERE category IS NOT NULL
  ORDER BY pickup_at ASC,id ASC LIMIT 6`]);
 const data=rows as {id:string;reference:string;pickup_at:string;category:PilotDriverPriority["category"];total:string|number}[];
 return {total:Number(data[0]?.total??0),items:data.map(r=>({id:r.id,reference:r.reference,pickupAt:new Date(r.pickup_at),category:r.category}))};
}
