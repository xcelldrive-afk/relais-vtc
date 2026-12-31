"use server";
import {driverIdOrRedirect} from "@/lib/driver-guard";
import {withUser} from "@/lib/db";
import {redirect} from "next/navigation";
export async function answerExercise(form:FormData){
 const id=await driverIdOrRedirect(),slot=String(form.get("slot")??""),answer=String(form.get("answer")??"");
 if(!/^\d{1,12}$/.test(slot)||!["accepted","declined"].includes(answer))redirect("/espace/propositions");
 await withUser(id,sql=>[sql`SELECT app.answer_gps_test(${slot}::bigint,${answer})`]);
 redirect("/espace/propositions/test/"+slot);
}
