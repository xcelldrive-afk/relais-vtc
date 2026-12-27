import "server-only";
import {z} from "zod";
import {withUser} from "@/lib/db";

import {changeReference,changeId} from "./passenger-change-input";
const kind=z.enum(["modify","cancel"]);
const request=z.object({id:z.uuid(),kind,note:z.string().min(1).max(500),created_at:z.iso.datetime({offset:true}),read_at:z.iso.datetime({offset:true}).nullable()});
const context=z.object({reference:z.string().regex(changeReference),status:z.string(),pickup:z.string(),dropoff:z.string(),company:z.string(),pickup_at:z.iso.datetime({offset:true}),can_request:z.boolean(),request:request.nullable()});
export type ChangeRequest=z.infer<typeof request>;
export type ChangeContext=z.infer<typeof context>;
export type ChangeInput={reference:string;request:string;kind:z.infer<typeof kind>;note:string};

export async function passengerChangeContext(id:string,reference:string){
 if(!changeReference.test(reference))return null;
 const [rows]=await withUser(id,sql=>[sql`SELECT app.passenger_change_context(${reference}) AS data`]);
 return context.nullable().parse(rows[0]?.data??null);
}
export async function submitPassengerChange(id:string,input:ChangeInput){
 const [rows]=await withUser(id,sql=>[sql`SELECT app.passenger_submit_change(${input.reference},${input.request}::uuid,${input.kind},${input.note}) AS status`]);
 return rows[0]?.status;
}
export async function driverChangeContext(id:string,booking:string){
 if(!changeId.test(booking))return null;
 const [rows]=await withUser(id,sql=>[sql`SELECT app.driver_change_context(${booking}::uuid) AS data`]);
 return request.nullable().parse(rows[0]?.data??null);
}
export async function readDriverChange(id:string,booking:string,requestId:string){
 const [rows]=await withUser(id,sql=>[sql`SELECT app.driver_read_change(${booking}::uuid,${requestId}::uuid) AS status`]);
 return rows[0]?.status;
}
