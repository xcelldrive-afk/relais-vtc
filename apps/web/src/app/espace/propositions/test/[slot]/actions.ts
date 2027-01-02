"use server";
import {driverIdOrRedirect} from "@/lib/driver-guard";
import {withUser} from "@/lib/db";
import {redirect} from "next/navigation";
import {qaPilotEnvironment} from "@/lib/orders/qa-dispatch";
export async function answerExercise(form:FormData){
 const id=await driverIdOrRedirect(),slot=String(form.get("slot")??""),answer=String(form.get("answer")??"");
 if(!qaPilotEnvironment(process.env))redirect("/espace/propositions");
 if(!/^\d{1,12}$/.test(slot)||!["accepted","declined"].includes(answer))redirect("/espace/propositions");
 const target="/espace/propositions/test/"+slot;
 try {
  await withUser(id,sql=>[sql`SELECT app.answer_gps_test(${slot}::bigint,${answer})`]);
 } catch {
  // Une panne peut survenir après la validation SQL : ne jamais réessayer automatiquement.
  redirect(target+"?reponse=incertaine");
 }
 // La page relit la réponse autoritaire, y compris si SQL a refusé un doublon ou une expiration.
 redirect(target);
}
