"use client";
import {useActionState} from "react";
import {FormMessage,SubmitButton} from "@/components/form";
import type {FleetShareConsent} from "@/lib/drivers/fleet-vehicles";
import {fleetVehicleAction} from "./actions";
export function ShareVehicleForm({fleet,target,kind,consent=null}:{fleet:string;target:string;kind:"share"|"revoke";consent?:FleetShareConsent|null}){
 const [state,action]=useActionState(fleetVehicleAction.bind(null,fleet,target,kind,consent),null);
 return <form action={action} className="grid gap-3 min-w-0 pt-3">
  <label className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" className="size-5 shrink-0 accent-brand" name="confirm" required value="yes"/><span>{kind==="share"?"Je consens à rendre ces caractéristiques et mon nom professionnel visibles aux membres vérifiés actuels et futurs de cette équipe.":"Je confirme le retrait de cette visibilité pour l’équipe."}</span></label>
  <FormMessage state={state}/><SubmitButton pending="Enregistrement…">{kind==="share"?"Partager les caractéristiques":"Retirer la visibilité"}</SubmitButton>
 </form>;
}
