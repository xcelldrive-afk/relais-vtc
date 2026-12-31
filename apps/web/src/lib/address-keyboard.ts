/** Entrée confirme uniquement une suggestion explicitement surlignée, jamais un texte libre.
 * Les touches de composition et un champ déjà validé gardent leur comportement natif.
 */
export function addressEnterAction({selected,visible,active,count,resolving,disabled,composing}:{
 selected:boolean;visible:boolean;active:number;count:number;resolving:boolean;disabled:boolean;composing:boolean;
}):"native"|"wait"|"open"|"choose"{
 if(composing||disabled||selected)return "native";
 if(resolving||count===0)return "wait";
 if(visible&&Number.isInteger(active)&&active>=0&&active<count)return "choose";
 return "open";
}
