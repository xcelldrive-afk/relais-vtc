import {expect,it} from "vitest";
import {bookingPortalAccess,canRequestBookingOffers,bookingModeForChoice,filterBookingDrivers,bookingPortalHub,sortByPrice,nextComparisonBatch as batch,nextComparisonPage,retryComparisonPages,summarizeComparisonPages as summary,type BookingDriverCard,type ComparisonPage} from "./booking-portal";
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
 const pages:ComparisonPage[]=[{prices:{a:{cents:5000},b:{unavailable:true as const}},estimated:false,error:""},{prices:{c:{cents:2000}},estimated:true,error:""}];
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


it("relance uniquement les lots en échec en conservant les prix des autres lots",()=>{
 const slugs=Array.from({length:29},(_,i)=>"chauffeur-"+i);
 const good:ComparisonPage={prices:{"chauffeur-0":{cents:1000}},estimated:true,error:""};
 const bad:ComparisonPage={prices:{},estimated:false,error:"Calcul indisponible"};
 const last:ComparisonPage={prices:{"chauffeur-28":{cents:2000}},estimated:false,error:""};
 const pages=[good,bad,last];
 expect(nextComparisonPage(slugs,36,pages)).toBeNull();
 const retry=retryComparisonPages(pages);
 expect(retry).toEqual([good,undefined,last]);
 expect(pages).toEqual([good,bad,last]);
 expect(nextComparisonPage(slugs,36,retry)).toBe(1);
 expect(batch(slugs,36,1)).toEqual(slugs.slice(12,24));
 expect(summary(retry).prices).toEqual({"chauffeur-0":{cents:1000},"chauffeur-28":{cents:2000}});
 expect([...summary(retry).estimatedSlugs]).toEqual(["chauffeur-0"]);
 expect(summary(retry).errors).toEqual([]);
});
it("limite les relances aux lots affichés et ne boucle pas automatiquement",()=>{
 const slugs=Array.from({length:29},(_,i)=>"chauffeur-"+i);
 const good:ComparisonPage={prices:{a:{cents:1000}},estimated:false,error:""};
 const bad:ComparisonPage={prices:{},estimated:false,error:"Calcul indisponible"};
 const retry=retryComparisonPages([bad,bad,good]);
 expect(nextComparisonPage(slugs,36,retry)).toBe(0);
 retry[0]=bad;
 expect(nextComparisonPage(slugs,36,retry)).toBe(1);
 retry[1]=good;
 expect(nextComparisonPage(slugs,36,retry)).toBeNull();
 expect(nextComparisonPage(slugs,36,retryComparisonPages(retry))).toBe(0);
 expect(nextComparisonPage(slugs,12,[good,undefined,good])).toBeNull();
 expect(nextComparisonPage(slugs,24,[good])).toBe(1);
 expect(nextComparisonPage([],12,[])).toBeNull();
});

it("bloque toute offre en cas de panne Auth ou annuaire, même avec un trajet repris complet",()=>{
 expect(bookingPortalAccess({kind:"unavailable"},[])).toBe("unavailable");
 expect(bookingPortalAccess({kind:"guest"},null)).toBe("unavailable");
 expect(canRequestBookingOffers({kind:"unavailable"},[],true)).toBe(false);
 expect(canRequestBookingOffers({kind:"guest"},null,true)).toBe(false);
});
it("un compte non vérifié ou rattaché ne déclenche pas d'offre réseau",()=>{
 expect(bookingPortalAccess({kind:"unverified"},[])).toBe("unverified");
 expect(canRequestBookingOffers({kind:"unverified"},[],true)).toBe(false);
 expect(bookingPortalAccess({kind:"linked",slug:"habituel"},[])).toBe("ready");
 expect(canRequestBookingOffers({kind:"linked",slug:"habituel"},[],true)).toBe(false);
});
it("une liste vide n'est pas une panne et un trajet incomplet ne demande aucun prix",()=>{
 for(const kind of ["guest","unlinked","account"] as const){
  expect(bookingPortalAccess({kind},[])).toBe("ready");
  expect(canRequestBookingOffers({kind},[],false)).toBe(false);
  expect(canRequestBookingOffers({kind},[],true)).toBe(true);
 }
});
