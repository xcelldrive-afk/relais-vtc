/** Un tarif est associé à une sélection ET à sa révision.
 * undefined : calcul en cours ; null : calcul échoué ; objet : tarif utilisable.
 */
export type OrderQuoteSnapshot<Q>={key:string;revision:number;quote:Q|null};
export function currentOrderQuote<Q>(key:string,revision:number,snapshot:OrderQuoteSnapshot<Q>):Q|null|undefined{
 return snapshot.key===key&&snapshot.revision===revision?snapshot.quote:undefined;
}
