"use client";
import {useActionState} from "react";
import {FormMessage,SubmitButton} from "@/components/form";
import {verifyPilotStorage} from "./storage-actions";
export function StorageProbeForm(){
 const [state,action]=useActionState(verifyPilotStorage,null);
 return <form action={action} className="grid gap-3 rounded-xl border border-line p-4">
  <h3 className="font-semibold">Recette du coffre privé</h3>
  <p className="text-sm text-muted">Un fichier aléatoire de 32 octets est créé uniquement dans le coffre de test, lu puis supprimé. Aucun justificatif réel, aucun paiement ni message. Le résultat ne valide pas les droits de lecture entre chauffeurs.</p>
  <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="confirm" required className="mt-1"/>J’autorise cet essai fictif dans le pilote uniquement.</label>
  <FormMessage state={state}/><SubmitButton pending="Contrôle du coffre…">Tester le coffre privé</SubmitButton>
 </form>;
}
