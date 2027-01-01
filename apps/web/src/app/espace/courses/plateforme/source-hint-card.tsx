import { platformLabel, type RidePlatform } from "@relais/shared";
import type { PlatformHint } from "./source-hint";

export function PlatformSourceHintCard({hint,currentPlatform,onChoose}:{hint:PlatformHint;currentPlatform:string;onChoose:(p:RidePlatform)=>void}){
 if(hint.kind==="none")return null;
 if(hint.kind==="ambiguous")return <p role="status" className="rounded-xl bg-accent-soft p-3 text-sm">Source ambiguë : le texte ne permet pas de choisir une plateforme avec certitude. Sélectionne-la toi-même.</p>;
 const p=hint.platform,label=platformLabel(p);
 return <aside aria-label="Source possible" className="grid gap-2 rounded-xl border border-line bg-sunken p-3 text-sm">
  <p role="status">Source repérée dans le texte : <strong>{label}</strong>. C’est une indication, pas une identification vérifiée.</p>
  {!currentPlatform?<button type="button" onClick={()=>onChoose(p)} className="relais-action min-h-11 w-fit rounded-lg border border-line bg-raised px-3 font-semibold text-brand">Choisir {label}</button>:currentPlatform!==p?<p className="text-muted">Ta sélection reste inchangée.</p>:null}
  <p className="text-xs text-muted">Vérifie la référence et le montant NET à recevoir sur ton propre compte fournisseur.</p>
 </aside>;
}
