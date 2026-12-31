import {expect,it} from "vitest";
import {bookingModeForChoice,filterBookingDrivers,bookingPortalHub,sortByPrice,type BookingDriverCard} from "./booking-portal";
const d=(slug:string,city:string,seats:number|null,minimumCents:number,category="berline"):BookingDriverCard=>({slug,company:slug,city,vehicle:null,category,seats,minimumCents});
const list=[d("petit","Nantes",2,1000),d("grand","Nantes",7,5000,"van"),d("inconnu","Nantes",null,100),d("autre","Rezé",5,2000)];
it("filtre la ville, capacité et catégorie sans présumer la capacité inconnue",()=>{
 expect(filterBookingDrivers(list,{city:"Nantes",category:"",passengers:4}).map(x=>x.slug)).toEqual(["grand","inconnu"]);
 expect(filterBookingDrivers(list,{city:"reze",category:"",passengers:4}).map(x=>x.slug)).toEqual(["autre"]);
 expect(filterBookingDrivers(list,{city:"Nantes",category:"van",passengers:4}).map(x=>x.slug)).toEqual(["grand"]);
 expect(filterBookingDrivers(list,{city:"",category:"",passengers:99})).toEqual([]);
 expect(list.map(x=>x.slug)).toEqual(["petit","grand","inconnu","autre"]);
});
it("un client rattaché ne contourne pas son référent; l'invité n'obtient aucun rattachement",()=>{
 expect(bookingModeForChoice({kind:"linked",slug:"grand"},"grand")).toBe("linked");
 expect(bookingModeForChoice({kind:"linked",slug:"grand"},"autre")).toBe("blocked");
 expect(bookingModeForChoice({kind:"guest"},"autre")).toBe("guest");
 expect(bookingModeForChoice({kind:"unlinked"},"autre")).toBe("guest");
 expect(bookingModeForChoice({kind:"unverified"},"autre")).toBe("blocked");
 expect(bookingModeForChoice({kind:"unavailable"},"autre")).toBe("blocked");
});
it("les liens aéroport et gare ne contiennent que des lieux prédéfinis",()=>{
 expect(bookingPortalHub("aeroport")).toBe("/reserver?vers=aeroport-nantes-atlantique");
 expect(bookingPortalHub("gare","depuis")).toBe("/reserver?depuis=gare-de-nantes");
});

it("un compte autonome conserve son historique sans acquérir un référent",()=>{
 expect(bookingModeForChoice({kind:"account"},"autre")).toBe("account");
});
it("trouve un chauffeur par ses autres villes et son département",()=>{
 const d={slug:"a",company:"A",city:"Rezé",vehicle:null,category:null,seats:4,minimumCents:1,areas:["Nantes","44","Loire-Atlantique"]} as BookingDriverCard;
 for(const city of ["nantes","44","loire","reze"])expect(filterBookingDrivers([d],{city,category:"",passengers:1})).toHaveLength(1);
 expect(filterBookingDrivers([d],{city:"lyon",category:"",passengers:1})).toEqual([]);
});
it("classe par prix du trajet, sans prix ensuite, indisponibles à la fin",()=>{
 const list=["absent","cher","sans","bas"].map(slug=>({slug}));
 expect(sortByPrice(list,{absent:{unavailable:true},cher:{cents:5000},bas:{cents:3000}}).map(d=>d.slug)).toEqual(["bas","cher","sans","absent"]);
 expect(list[0]!.slug).toBe("absent");
});

// Les fonctions sont invoquées sur le module pour que le test rouge puisse s'exécuter avant l'implémentation.
import * as comparison from "./booking-portal";
const batch=(...args: [string[], number, number]) => (Reflect.get(comparison,"nextComparisonBatch") as (slugs:string[],limit:number,completed:number)=>string[])(...args);
type Page = { prices: Record<string,{cents:number}|{unavailable:true}>; estimated:boolean; error:string };
const summary=(pages:Page[]) => (Reflect.get(comparison,"summarizeComparisonPages") as (pages:Page[])=>{prices:Record<string,{cents:number}|{unavailable:true}>;estimatedSlugs:Set<string>;errors:string[]})(pages);
it("ne calcule que les douze chauffeurs affichés puis le lot suivant à la demande",()=>{
 const slugs=Array.from({length:29},(_,i)=>"chauffeur-"+i);
 expect(batch(slugs,12,0)).toEqual(slugs.slice(0,12));
 expect(batch(slugs,12,1)).toEqual([]);
 expect(batch(slugs,24,1)).toEqual(slugs.slice(12,24));
 expect(batch(slugs,36,2)).toEqual(slugs.slice(24));
 expect(batch(slugs,36,3)).toEqual([]);
 expect(batch([],12,0)).toEqual([]);
});
it("conserve les tarifs des lots précédents et classe le nouveau moins cher en premier",()=>{
 const pages:Page[]=[{prices:{a:{cents:5000},b:{unavailable:true as const}},estimated:false,error:""},{prices:{c:{cents:2000}},estimated:true,error:""}];
 const result=summary(pages);
 expect(result.prices).toEqual({a:{cents:5000},b:{unavailable:true},c:{cents:2000}});
 expect(sortByPrice([{slug:"a"},{slug:"b"},{slug:"c"}],result.prices).map(x=>x.slug)).toEqual(["c","a","b"]);
 expect([...result.estimatedSlugs]).toEqual(["c"]);
 expect(result.errors).toEqual([]);
});
it("un lot en erreur ne fait pas disparaître les prix réussis et n'invente pas de tarif",()=>{
 const result=summary([{prices:{a:{cents:4500}},estimated:true,error:""},{prices:{},estimated:false,error:"Calcul indisponible"},{prices:{c:{unavailable:true}},estimated:true,error:""}]);
 expect(result.prices).toEqual({a:{cents:4500},c:{unavailable:true}});
 expect([...result.estimatedSlugs]).toEqual(["a"]);
 expect(result.errors).toEqual(["Calcul indisponible"]);
});
