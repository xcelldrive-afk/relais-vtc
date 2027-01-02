import {describe,it,expect} from "vitest";
import {approximateOrigin,createProximityGate,addressSearchScope,decodeAddressResponse,decodePlace} from "./address-consent";
describe("proximité consentie et suggestions",()=>{
 it("ne transmet que des coordonnées arrondies et valides",()=>{
  expect(approximateOrigin({lat:47.212987,lon:-1.543891})).toEqual({lat:47.213,lon:-1.544});
  expect(approximateOrigin({lat:91,lon:0})).toBeNull();
  expect(approximateOrigin({lat:"47",lon:0})).toBeNull();
 });
 it("révoque toute réponse de localisation arrivée après désactivation",()=>{
  const gate=createProximityGate(),old=gate.begin();expect(gate.active(old)).toBe(true);
  gate.cancel();expect(gate.active(old)).toBe(false);
  const recent=gate.begin();expect(gate.active(recent)).toBe(true);expect(gate.active(old)).toBe(false);
 });
 it("les suggestions d'avant la révocation ou d'une autre saisie ne partagent pas le périmètre",()=>{
  const p={lat:47.21,lon:-1.54};
  expect(addressSearchScope("gare",p,false)).not.toBe(addressSearchScope("gare",null,false));
  expect(addressSearchScope("gare",p,false)).not.toBe(addressSearchScope("aéroport",p,false));
  expect(addressSearchScope("gare",p,false)).not.toBe(addressSearchScope("gare",p,true));
 });
 it("valide les lieux et trie seulement les distances connues lorsqu'il y a consentement",()=>{
  const near={label:"Gare proche",lat:47.21,lon:-1.54,kind:"poi",distanceMeters:20};
  const far={provider:"google",placeId:"poi-test",label:"Gare éloignée",distanceMeters:2000};
  const invalid={label:"Impossible",lat:999,lon:1,kind:"poi"};
  expect(decodeAddressResponse({places:[far,invalid,near,near]},true)).toEqual({places:[near,far],provider:null,error:null});
  const noOrigin=decodeAddressResponse({places:[far,near]},false);
  expect(noOrigin.places).toEqual([{provider:"google",placeId:"poi-test",label:"Gare éloignée"},{label:"Gare proche",lat:47.21,lon:-1.54,kind:"poi"}]);
 });
 it("ne confond pas résultat vide, échec et réponse illisible",()=>{
  expect(decodeAddressResponse({places:[],provider:"ign"},false)).toMatchObject({places:[],error:null});
  expect(decodeAddressResponse({places:[{label:"Sans coordonnées"}]},false).error).toBeTruthy();
  expect(decodeAddressResponse({},false).error).toBeTruthy();
  expect(decodeAddressResponse({places:[],erreur:"Trop de recherches"},false).error).toBe("Trop de recherches");
 });
 it("un lieu choisi nécessite des coordonnées valides et ne transporte pas la position du demandeur",()=>{
  expect(decodePlace({label:"Gare",lat:47,lon:-1,kind:"poi",distanceMeters:30,origin:{lat:1,lon:2}})).toEqual({label:"Gare",lat:47,lon:-1,kind:"poi"});
  expect(decodePlace({label:"Gare",lat:999,lon:0,kind:"poi"})).toBeNull();
 });
});
