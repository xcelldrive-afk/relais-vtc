import {describe,expect,it} from "vitest";
import {normalizeDraft, type RideDraft} from "@relais/shared";
import {preparePlatformImport,platformRideReady,type PlatformReadiness} from "./import-draft";
const now=new Date("2026-12-29T10:00:00Z");
const base=normalizeDraft({isRideRequest:true,pickupAt:"2027-01-03T11:00",pickupAddress:"Gare de Nantes",dropoffAddress:"Aéroport Nantes",passengers:4,luggage:0,clientName:"Passager A",clientPhone:"+33600000000",flightNumber:"AF1234",vehicleCategory:"electrique",options:["baby_seat","welcome_sign"]},now);
const ready:PlatformReadiness={platform:"transferz",platformRef:"TR-123",from:true,to:true,pickupAt:"2027-01-03T11:00",passengers:4,luggage:0,passengerName:"Voyageur test",amountCents:4500,notes:"",imported:true,reviewed:true};
describe("lecture de réservations externes",()=>{
 it("ne reporte ni référence, ni prix, ni plateforme de l'ancienne demande",()=>{
  const result=preparePlatformImport(base);
  expect(result).toMatchObject({platform:"",platformRef:"",amount:"",fromText:"Gare de Nantes",toText:"Aéroport Nantes",pickupAt:"2027-01-03T11:00",passengers:4,luggage:0,vehicle:"electrique",passengerName:"Passager A",passengerPhone:"+33600000000"});
  expect(result?.notes).toContain("AF 1234");
 });
 it("laisse les inconnues vides et ne confond pas zéro avec une absence",()=>{
  const partial=preparePlatformImport(normalizeDraft({isRideRequest:true,pickupAddress:"Gare de Nantes"},now));
  expect(partial).toMatchObject({pickupAt:"",passengers:null,luggage:null,passengerName:"",passengerPhone:"",toText:"",notes:""});
  expect(partial?.warnings.length).toBeGreaterThan(0);
  expect(preparePlatformImport({...base,luggage:0})?.luggage).toBe(0);
  expect(preparePlatformImport({...base,isRideRequest:false})).toBeNull();
 });
 it("conserve le nombre d'options et signale les choix non résolus",()=>{
  const d:RideDraft={...base,options:{baby_seat:2,booster:1},optionChoices:[["child_seat","booster"]],uncertain:["options"]};
  const text=preparePlatformImport(d)?.notes;
  expect(text).toContain("× 2");expect(text).toContain("ou");expect(preparePlatformImport(d)?.warnings.join(" ")).toMatch(/siège|option/i);
 });
 it("ne réduit pas un groupe ni un retour à une fausse réservation simple",()=>{
  const g=preparePlatformImport({...base,group:{people:12,luggage:8}});
  expect(g).toMatchObject({separateRide:true,passengers:null,luggage:null});
  expect(g?.warnings.join(" ")).toContain("12");
  const r=preparePlatformImport({...base,returnAt:"2027-01-03T16:00"});
  expect(r?.separateRide).toBe(true);expect(r?.warnings.join(" ")).toMatch(/retour/i);
 });
 it("ne tronque pas une note qui dépasse la limite après ajout des références et options",()=>{
  const r=preparePlatformImport({...base,notes:"x".repeat(500)});
  expect(r?.notes.length).toBeGreaterThan(500);expect(r?.warnings.join(" ")).toContain("500");
  expect(platformRideReady({...ready,notes:r!.notes})).toBe(false);
 });
 it("bloque les champs manquants, valeurs invalides ou import non vérifié, permet zéro bagage",()=>{
  expect(platformRideReady(ready)).toBe(true);
  for(const partial of [{passengers:null},{luggage:null},{pickupAt:""},{platformRef:""},{amountCents:0},{amountCents:1000001},{passengerName:""},{reviewed:false},{to:false}]){
   expect(platformRideReady({...ready,...partial})).toBe(false);
  }
  expect(platformRideReady({...ready,imported:false,reviewed:false})).toBe(true);
 });
});
