"use client";
import {useActionState} from "react";
import {FormMessage,SubmitButton} from "@/components/form";
import {choosePassengerQuoteAction} from "./actions";
export function PassengerChooseForm({reference,invite,cents}:{reference:string;invite:string;cents:number}){
 const [state,action]=useActionState(choosePassengerQuoteAction,null);
 return <form action={action} className="grid min-w-0 grid-cols-1 gap-3">
  <input type="hidden" name="reference" value={reference}/><input type="hidden" name="invite" value={invite}/><input type="hidden" name="cents" value={cents}/>
  <label className="flex items-start gap-2 text-sm"><input type="checkbox" required name="ack" className="mt-1 size-4 shrink-0"/>Je choisis cette proposition sous réserve de validation finale.</label>
  <FormMessage state={state}/><SubmitButton pending="Enregistrement…">Choisir cette proposition</SubmitButton>
 </form>;
}
