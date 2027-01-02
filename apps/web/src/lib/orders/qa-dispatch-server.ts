import "server-only";
import {sqlOwner} from "@/lib/db";
import {qaEligibility} from "./qa-eligibility";
import {qaConfig,qaSlot,qaScenario} from "./qa-dispatch";
import {isAppToken,sendToApp} from "@/lib/push-app";
/** Une tentative par créneau ; aucun appel au moteur de réservation ni à un service payant. */
export async function runGpsExercise(config:NonNullable<ReturnType<typeof qaConfig>>,now=Date.now()){
 const slot=qaSlot(now),s=qaScenario(slot),at=new Date(now+20*60_000).toISOString();
 const {eligible}=await qaEligibility(config.ids,s,at);
 if(Date.now()>=config.until||qaSlot(Date.now())!==slot)return {slot,devices:0,expoAccepted:0};
 const rows=await sqlOwner()`SELECT * FROM app.gps_test_prepare(${slot}::bigint,${config.ids}::uuid[],${JSON.stringify(eligible)}::jsonb,${s.pickup.label},${s.dropoff.label},${at}::timestamptz)` as {endpoint:string}[];
 // No re-send on ambiguity. A repeated scheduler call returns zero endpoints.
 const tokens=rows.map(r=>r.endpoint).filter(isAppToken);
 if(Date.now()>=config.until||qaSlot(Date.now())!==slot)return {slot,devices:tokens.length,expoAccepted:0};
 const sent=tokens.length?await sendToApp(tokens.map(token=>({token,title:"[TEST] Proposition Relais VTC",body:"Exercice fictif, aucun déplacement. Ouvre pour répondre.",url:"/espace/propositions/test/"+slot}))):0;
 if(tokens.length)await sqlOwner()`UPDATE app.gps_test_runs SET accepted_push=${sent}::int WHERE slot=${slot}::bigint`;
 return {slot,devices:tokens.length,expoAccepted:sent};
}
