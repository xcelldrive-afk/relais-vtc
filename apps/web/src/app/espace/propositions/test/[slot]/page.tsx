import type {Metadata} from "next";
import {notFound} from "next/navigation";
import {connection} from "next/server";
import {driverIdOrRedirect} from "@/lib/driver-guard";
import {withUser} from "@/lib/db";
import {Back} from "@/components/ui";
import {answerExercise} from "./actions";
export const metadata:Metadata={title:"Exercice GPS",robots:{index:false,follow:false}};
export default async function ExercisePage({params}:{params:Promise<{slot:string}>}){
 await connection();const id=await driverIdOrRedirect(),{slot}=await params;
 if(!/^\d{1,12}$/.test(slot))notFound();
 const [rows]=await withUser(id,sql=>[sql`SELECT * FROM app.my_gps_test(${slot}::bigint)`]);
 const r=(rows as {pickup:string;dropoff:string;pickup_at:string;distance_m:number;rank:number;answer:string|null;expired:boolean}[])[0];
 if(!r)notFound();
 return <main className="mx-auto grid max-w-xl gap-5 px-5 py-8">
  <Back href="/espace/propositions">Propositions</Back>
  <div className="rounded-2xl border border-line bg-raised p-5"><p className="font-bold text-brand">EXERCICE · TEST UNIQUEMENT</p><h1 className="mt-2 text-3xl font-bold">Proposition fictive</h1><p className="mt-3 text-muted">Aucun client réel. Aucun déplacement, aucune course facturée, aucune commission.</p></div>
  <div className="grid gap-3 rounded-2xl border border-line bg-raised p-5"><p>Départ : <strong>{r.pickup}</strong></p><p>Arrivée : <strong>{r.dropoff}</strong></p><p>Distance GPS à vol d’oiseau au moment du test : <strong>{(Number(r.distance_m)/1000).toFixed(2)} km</strong></p><p>Rang de proximité : <strong>{r.rank}</strong></p></div>
  {r.answer?<p role="status" className="font-bold">{r.answer==="accepted"?"Test accepté":"Test refusé"} · réponse enregistrée.</p>:r.expired?<p>Exercice expiré.</p>:<form action={answerExercise} className="grid gap-3 sm:grid-cols-2"><input type="hidden" name="slot" value={slot}/><button name="answer" value="accepted" className="min-h-12 rounded-xl bg-brand px-4 font-bold text-white">Accepter le test</button><button name="answer" value="declined" className="min-h-12 rounded-xl border border-line px-4 font-semibold">Refuser le test</button></form>}
 </main>;
}
