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
