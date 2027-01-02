import {describe,it,expect} from "vitest";
import {buildFleetDeadlines,filterFleetDeadlines,parseDeadlineQuery} from "./fleet-deadlines";
import type {InventoryVehicle} from "./vehicle-inventory";
import type {VehicleCompliance} from "./vehicle-document-kinds";
const v:InventoryVehicle={id:"v1",make:"Mercedes",model:"V",plate:"AB-123-CD",active:true,category:"van",seats:6,luggage:5,revision:0,insurance:"2026-12-23",inspection:"2027-01-23",maintenance:null};
const s:VehicleCompliance={vehicleId:"v1",make:v.make,model:v.model,plate:v.plate,active:true,states:{carte_grise:"approved",assurance_vehicule:"expired",controle_technique:"expiring"}};
const today="2026-12-24";
describe("échéances privées du parc",()=>{
 it("sépare dates déclarées et pièces examinées, sans présumer une validité",()=>{
 const items=buildFleetDeadlines([v],[s],today);
 expect(items.map(x=>[x.kind,x.bucket])).toEqual([["insurance","urgent"],["assurance_vehicule","urgent"],["inspection","soon"],["controle_technique","soon"],["maintenance","review"]]);
 expect(items.find(x=>x.kind==="assurance_vehicule")?.date).toBeNull();
 });
 it("distingue la date du jour, les dates futures et les échéances absentes",()=>{
 const items=buildFleetDeadlines([{...v,insurance:today,inspection:"2027-01-24",maintenance:null}],[],today);
 expect(items.map(x=>[x.kind,x.bucket])).toEqual([["insurance","soon"],["maintenance","review"],["documents","unavailable"]]);
 });
 it("ne transforme pas un échec documentaire ou un changement d'identité en dossier vide ou validé",()=>{
 for(const docs of [null,[{...s,plate:"DIFFERENT"}],[{...s,active:false}]]){
 const items=buildFleetDeadlines([v],docs,today);
 expect(items.filter(x=>x.source==="document").map(x=>x.bucket)).toEqual(["unavailable"]);
 }
 });
 it("ignore les états d'un véhicule non détenu et filtre explicitement les véhicules actifs",()=>{
 const items=buildFleetDeadlines([v,{...v,id:"v2",active:false}],[s,{...s,vehicleId:"other"}],today);
 expect(items.some(x=>x.vehicle.id==="other")).toBe(false);
 expect(filterFleetDeadlines(items,parseDeadlineQuery(undefined,"active")).every(x=>x.vehicle.active)).toBe(true);
 expect(filterFleetDeadlines(items,parseDeadlineQuery("all","inactive")).every(x=>!x.vehicle.active)).toBe(true);
 });
 it("filtre les urgences sans compter les pièces à vérifier comme échues",()=>{
 const items=buildFleetDeadlines([v],[{...s,states:{...s.states,carte_grise:"submitted"}}],today);
 expect(filterFleetDeadlines(items,parseDeadlineQuery("urgent","all")).length).toBe(2);
 expect(filterFleetDeadlines(items,parseDeadlineQuery("review","all")).map(x=>x.kind)).toEqual(["maintenance","carte_grise"]);
 });
 it("ne conserve pas de paramètres non reconnus",()=>expect(parseDeadlineQuery("invalid","invalid")).toEqual({view:"all",scope:"all"}));
});

it("un premier contrôle non exigible à plus de trente jours ne génère pas une pièce manquante ni date déclarative à compléter",()=>{
 const doc={...s,firstInspectionDue:"2027-05-07",states:{...s.states,controle_technique:"not_yet_due"}} as unknown as VehicleCompliance;
 const items=buildFleetDeadlines([{...v,inspection:null}],[doc],today);
 expect(items.some(x=>x.kind==="inspection"||x.kind==="controle_technique")).toBe(false);
});
it("rappelle à trente jours le premier contrôle issu de la carte grise, sans le présenter comme déjà approuvé",()=>{
 const doc={...s,firstInspectionDue:"2027-01-15",states:{...s.states,controle_technique:"not_yet_due"}} as unknown as VehicleCompliance;
 const items=buildFleetDeadlines([{...v,inspection:null}],[doc],today);
 expect(items.find(x=>x.kind==="controle_technique")).toMatchObject({bucket:"soon",date:"2027-01-15",source:"document"});
 expect(items.some(x=>x.kind==="inspection")).toBe(false);
});
it("à échéance ou après, le CT absent devient une tâche datée, pas une dispense",()=>{
 const doc={...s,firstInspectionDue:"2026-12-23",states:{...s.states,controle_technique:"missing"}} as unknown as VehicleCompliance;
 const items=buildFleetDeadlines([{...v,inspection:null}],[doc],today);
 expect(items.find(x=>x.kind==="controle_technique")).toMatchObject({bucket:"urgent",date:"2026-12-23"});
 expect(items.some(x=>x.kind==="inspection")).toBe(false);
});
