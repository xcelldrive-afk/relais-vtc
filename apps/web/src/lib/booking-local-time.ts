import {parisLocalToUtc,toParisLocal} from "@relais/shared";

/** Une heure publique doit correspondre exactement à l'heure saisie, même au changement d'heure.
 * À l'automne, on conserve le choix actuel de la deuxième occurrence (heure d'hiver).
 */
export function bookingLocalToUtc(local:string):Date|null{
 const at=parisLocalToUtc(local);
 return at&&toParisLocal(at)===local?at:null;
}
export function bookingTimeReady(local:string,min:string):boolean{
 const at=bookingLocalToUtc(local),earliest=bookingLocalToUtc(min);
 return !!at&&!!earliest&&at.getTime()>=earliest.getTime();
}
