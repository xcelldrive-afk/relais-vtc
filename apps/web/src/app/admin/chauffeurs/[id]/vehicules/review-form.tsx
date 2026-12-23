"use client";
import {useActionState} from "react";import {FormMessage} from "@/components/form";import {useFormStatus} from "react-dom";import type {VehicleDoc} from "@/lib/drivers/vehicle-documents";import {reviewVehicleDocAction} from "./actions";
function Decisions(){const {pending}=useFormStatus();return <div className="grid gap-2 sm:grid-cols-2"><button type="submit" name="decision" value="approve" disabled={pending} className="min-h-12 rounded-xl bg-brand px-3 font-bold text-brand-ink disabled:opacity-60">{pending?"En cours…":"Valider la pièce"}</button><button type="submit" name="decision" value="reject" disabled={pending} className="min-h-12 rounded-xl border border-line px-3 font-bold disabled:opacity-60">Refuser la pièce</button></div>;}
export function VehicleReviewForm({driver,doc}:{driver:string;doc:VehicleDoc}){
 const [state,action]=useActionState(reviewVehicleDocAction.bind(null,driver),null);
 return <form action={action} className="grid min-w-0 gap-3 border-t border-line pt-3">
  <input type="hidden" name="doc" value={doc.id}/><input type="hidden" name="vehicle" value={doc.vehicleId}/><input type="hidden" name="make" value={doc.make}/><input type="hidden" name="model" value={doc.model}/><input type="hidden" name="plate" value={doc.plate??""}/>
  <label className="flex min-h-11 items-start gap-3 text-sm font-semibold"><input type="checkbox" name="confirm" value="yes" required className="mt-1 h-5 w-5 shrink-0 accent-brand"/><span>J’ai consulté cette version et contrôlé son rattachement au véhicule.</span></label>
  <label className="grid gap-1 text-sm font-semibold text-muted">Motif (obligatoire en cas de refus)<textarea name="note" rows={2} maxLength={300} className="min-h-12 w-full rounded-xl border border-line bg-raised p-3 text-base"/></label>
  <FormMessage state={state}/><Decisions/>
 </form>;
}
