"use client";
import {useActionState} from "react";
import {FormMessage,SubmitButton} from "@/components/form";
import type {VehicleDoc} from "@/lib/drivers/vehicle-documents";
import {confirmVehicleRegistrationAction} from "./actions";
export function VehicleRegistrationForm({driver,doc}:{driver:string;doc:VehicleDoc}){
 const [state,action]=useActionState(confirmVehicleRegistrationAction.bind(null,driver),null);
 return <form action={action} className="grid gap-3 border-t border-line pt-3">
 <input type="hidden" name="doc" value={doc.id}/><input type="hidden" name="vehicle" value={doc.vehicleId}/><input type="hidden" name="make" value={doc.make}/><input type="hidden" name="model" value={doc.model}/><input type="hidden" name="plate" value={doc.plate??""}/>
 <label className="grid gap-1 text-sm font-semibold">Date de première mise en circulation (rubrique B de la carte grise)<input type="date" name="firstRegisteredOn" required className="min-h-12 rounded-xl border border-line bg-raised px-3"/></label>
 <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="confirm" value="yes" required className="mt-1"/>J’ai contrôlé la date sur cette carte grise approuvée.</label>
 <p className="text-xs text-muted">Le premier contrôle technique VTC est exigé au plus tard un an après la première mise en circulation. Cette date ne valide pas le véhicule.</p>
 <FormMessage state={state}/><SubmitButton pending="Enregistrement…">Confirmer la date de première circulation</SubmitButton>
 </form>;
}
