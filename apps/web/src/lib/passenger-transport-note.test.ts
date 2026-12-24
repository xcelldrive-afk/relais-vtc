import {describe,it,expect} from "vitest";
import {passengerTransportNote} from "./passenger-transport-note";
import {readTransportReference} from "./transport-reference";
const fields={pilot:true,flight:"AF7501",train:"",arrivalDate:"2026-12-25",location:"CDG",departureDate:"2026-12-24",message:"Terminal à préciser"};
describe("référence de transport du passager",()=>{
 it("transmet le lieu et la date du billet sans modifier la demande de course",()=>{
  const result=passengerTransportNote(fields);
  expect(result).not.toHaveProperty("error");
  if("message" in result){
   expect(result.message).toContain("Terminal à préciser");
   expect(readTransportReference(result.message)).toMatchObject({kind:"flight",number:"AF7501",date:"2026-12-25",location:"CDG",departureDate:"2026-12-24"});
  }
 });
 it("conserve l'ancien numéro seul si la précision est laissée vide",()=>{
  expect(passengerTransportNote({...fields,arrivalDate:"",location:"",departureDate:""})).toEqual({message:"Vol : AF7501 · Terminal à préciser"});
 });
 it("refuse les précisions partielles ou incohérentes au lieu de les perdre",()=>{
  expect(passengerTransportNote({...fields,location:""})).toHaveProperty("error");
  expect(passengerTransportNote({...fields,arrivalDate:"2026-02-31"})).toHaveProperty("error");
  expect(passengerTransportNote({...fields,train:"8911"})).toHaveProperty("error");
  expect(passengerTransportNote({...fields,flight:"",train:"8911",location:"87481002"})).toHaveProperty("error");
 });
 it("ne tronque pas une référence structurée pour faire entrer le message",()=>{
  expect(passengerTransportNote({...fields,message:"x".repeat(490)})).toHaveProperty("error");
 });
 it("ne modifie pas les parcours hors pilote",()=>{
  expect(passengerTransportNote({...fields,pilot:false})).toEqual({message:"Vol : AF7501 · Terminal à préciser"});
 });
});
