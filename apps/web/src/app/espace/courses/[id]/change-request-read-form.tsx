"use client";
import {useActionState} from "react";
import {FormMessage,SubmitButton} from "@/components/form";
import {markChangeReadAction} from "./change-request-actions";
export function ChangeRequestReadForm({booking,request}:{booking:string;request:string}){
 const [state,action]=useActionState(markChangeReadAction,null);
 return <form action={action} className="grid gap-2"><input type="hidden" name="booking" value={booking}/><input type="hidden" name="request" value={request}/><FormMessage state={state}/><SubmitButton pending="Enregistrement…">Marquer comme lu</SubmitButton></form>;
}
