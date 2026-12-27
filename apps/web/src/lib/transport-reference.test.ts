import {describe,it,expect} from "vitest";
import {formatTransportReference,readTransportReference,parseTransportQuery,transportPrefill} from "./transport-reference";
const overnight={kind:"flight",number:"AF 7501",date:"2026-12-25",location:"CDG",departureDate:"2026-12-24"} as const;
describe("référence de transport conservée dans la réservation",()=>{
 it("conserve l'aéroport et les dates exactes d'un vol de nuit",()=>{
  const text=formatTransportReference(overnight);
  expect(text).toContain("CDG");expect(text).toContain("2026-12-24");
  expect(readTransportReference("Préciser le terminal · "+text)).toEqual({kind:"flight",number:"AF7501",date:"2026-12-25",location:"CDG",departureDate:"2026-12-24",ambiguous:false});
 });
 it("conserve la gare et la date d'arrivée séparées du départ de la course",()=>{
  const text=formatTransportReference({kind:"train",number:"08911",date:"2026-12-24",location:"87484006"});
  expect(transportPrefill("2026-12-25T01:00",readTransportReference(text))).toMatchObject({kind:"train",number:"08911",date:"2026-12-24",location:"87484006",departureDate:""});
 });
 it("relit le format historique avec gare connue",()=>{
  expect(readTransportReference("Train 8911 · 2026-12-24 · Rennes · note")).toMatchObject({kind:"train",number:"8911",date:"2026-12-24",location:"87471003",ambiguous:false});
 });
 it("ne choisit jamais Nantes par défaut pour un numéro seul",()=>{
  expect(transportPrefill("2026-12-25T01:00",readTransportReference("Vol : AF7501"))).toMatchObject({kind:"flight",number:"AF7501",date:"2026-12-25",location:"",departureDate:""});
 });
 it("un numéro importé seul ne masque pas une référence structurée concordante",()=>{
  expect(readTransportReference("Vol AF7501 · "+formatTransportReference(overnight))).toMatchObject({location:"CDG",date:"2026-12-25",ambiguous:false});
 });
 it("n'invente aucun choix devant deux références ou deux dates incompatibles",()=>{
  expect(readTransportReference(formatTransportReference(overnight)+" · Train : 8911")).toEqual({ambiguous:true});
  expect(readTransportReference(formatTransportReference(overnight)+" · "+formatTransportReference({...overnight,date:"2026-12-26"}))).toEqual({ambiguous:true});
  expect(transportPrefill("2026-12-25T01:00",{ambiguous:true})).toMatchObject({number:"",location:"",ambiguous:true});
 });
 it("refuse date fictive, lieu hors liste, train avec date de décollage",()=>{
  expect(parseTransportQuery({...overnight,date:"2026-02-31"})).toBeNull();
  expect(parseTransportQuery({...overnight,location:"XXX"})).toBeNull();
  expect(parseTransportQuery({...overnight,kind:"train",number:"8911",location:"87481002"})).toBeNull();
 });
});
